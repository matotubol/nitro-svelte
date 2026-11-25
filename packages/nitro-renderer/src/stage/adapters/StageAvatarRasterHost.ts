import type { ExtractedImage } from '@nitrodevco/nitro-api';
import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import { Container, Sprite, Texture as PixiTexture } from 'pixi.js';

import type {
    AvatarRasterHost,
    AvatarTextureHandle,
} from '../../avatar/host/AvatarRasterHost';
import { extractHostImage } from '../../avatar/host/HostImageExtract';
import { GetTickerTime } from '../../utils/GetTickerTime';
import { IS_DEV } from '../../utils/IsDev';
import { SubmitTally } from '../../utils/SubmitTally';
import type { GpuService } from '../gpu/GpuService';
import type { TextureLease } from '../gpu/TextureLease';

class LeaseHandle implements AvatarTextureHandle {
    private _lease: TextureLease;

    constructor(lease: TextureLease) {
        this._lease = lease;
    }

    public get texture(): Texture {
        return this._lease.texture;
    }

    public get alive(): boolean {
        return this._lease.alive;
    }

    public retain(): AvatarTextureHandle {
        this._lease.retain();

        return this;
    }

    public release(): void {
        this._lease.release();
    }
}

// GpuService-backed host: composed avatar images live in arena leases whose final
// release funnels through the deferred reclaim queue — nothing the scene can still
// reference is ever repainted-by-reuse or destroyed mid-frame. Renders stay direct
// (not queued) because getImage consumers read the target synchronously.
export class StageAvatarRasterHost implements AvatarRasterHost {
    private _gpu: GpuService;

    // Both persistent, both allocation-free at steady state: a compose costs one
    // setSize and two addChild/removeChildren calls, never a new Container or Sprite.
    // The wrapper is never destroyed and never holds a child between renders, so it can
    // never keep an avatar tree (or its leased target) alive past its own reclaim.
    //
    // EVERY compose goes through it, slot or not, and that is a leak fix rather than
    // tidiness. `AbstractRenderer.render` calls `options.container.enableRenderGroup()`;
    // `enableRenderGroup` takes a RenderGroup from `BigPool` and `Container.destroy`
    // never returns it, so every throwaway root mints a fresh RenderGroup with a fresh
    // `InstructionSet` uid — and pixi's `BatcherPipe` keys `_batchersByInstructionSet`
    // by that uid, is registered with no GC runner, and prunes nothing (its own
    // `destroy()` clears `_activeBatches` only). Each stranded entry owns a
    // `DefaultBatcher` holding a `BatchGeometry` with two GPU-backed buffers. One
    // persistent root means ONE instruction-set uid for the life of the host, on the
    // non-canonical path too — which is the one every chat-bubble face and the whole
    // device-restart window takes.
    private _wrapper = new Container();

    // The slot clear. `Texture.WHITE` at tint 0xFFFFFF / alpha 1 is premultiplied
    // (1,1,1,1), and `erase` multiplies the destination by zero in both colour and
    // alpha on both backends — a true RGBA=(0,0,0,0) write over exactly the covered
    // rect, not a composite. NEVER tint it and never lower its alpha: WebGPU's erase
    // colour factor is `one-minus-src` (per-channel colour) while WebGL's is
    // `one-minus-src-alpha`, so a tint clears different channels on the two backends.
    // And never substitute blendMode 'none': on WebGPU it zeroes RGB but leaves alpha
    // at 1, i.e. an opaque black slot.
    private _eraseQuad = new Sprite(PixiTexture.WHITE);

    constructor(gpu: GpuService) {
        this._gpu = gpu;
        this._eraseQuad.blendMode = 'erase';
    }

    // the composed frame: the one lease the atlas exists for
    public leaseFrame(width: number, height: number): AvatarTextureHandle {
        return new LeaseHandle(
            this._gpu.leaseAvatarTarget(Math.max(1, width), Math.max(1, height)),
        );
    }

    // Straight to TextureArena, never the atlas. A TextureArena texture is its own
    // source, so a compose targeting one may safely sample anything — including a
    // slot. That is what makes this the correct destination for every intermediate
    // that is later sampled or read back. `GpuService.lease` cannot return a slot, so
    // the routing IS the enforcement.
    public leaseScratch(width: number, height: number): AvatarTextureHandle {
        return new LeaseHandle(
            this._gpu.lease(Math.max(1, width), Math.max(1, height)),
        );
    }

    /**
     * One renderer submit, whichever backend served the lease — so the single
     * `SubmitTally.note()` below stays exhaustive and must not be doubled.
     *
     * An atlas slot is a sub-rect of a page shared with ~300 other live avatar frames.
     * `clear: true` there is a whole-attachment operation on BOTH backends (WebGPU
     * resolves it to `loadOp: 'clear'`; WebGL issues a bare `gl.clear`, and pixi sets
     * no scissor rect anywhere in the library), so it would wipe the entire page. The
     * erase quad is the only per-rect clear available, and it is drawn FIRST — order
     * is load-bearing, the quad must land under the new frame, not over it.
     *
     * Containment is the viewport `RenderTargetSystem.bind` derives from
     * `texture.frame`: triangles cannot emit fragments outside it. That is why the quad
     * is sized one pixel proud on every side — the overhang is clipped for free, and
     * the `frame.width * resolution + 0.5 | 0` rounding can never leave an uncleared
     * edge column behind.
     *
     * Expect exactly two draw calls per atlas compose: the quad's differing blend mode
     * forces a batch break, and `Texture.WHITE` takes one extra slot in that compose's
     * texture bind group. That is the atlas's cost, not a regression.
     *
     * Precondition, and true of every caller today: `container` is a DETACHED root. The
     * wrapper parents it for the duration of the submit, so a container that had a
     * parent would be silently reparented and then orphaned.
     */
    public render(container: Container, target: Texture): void {
        // headless (no renderer): skip; leases stay blank, lifetimes still hold
        const renderer = this._gpu.renderer;

        if (!renderer) return;

        SubmitTally.note();

        const slot = this._gpu.isAtlasSlot(target);

        if (slot) {
            if (IS_DEV) this.assertNoSelfSample(container, target);

            const frame = target.frame;

            this._eraseQuad.setSize(frame.width + 2, frame.height + 2);
            this._eraseQuad.position.set(-1, -1);
            this._wrapper.addChild(this._eraseQuad);
        }

        // The caller's tree is nested rather than handed to the renderer as the root,
        // so the persistent wrapper is the only root this host ever renders (see its
        // declaration: a fresh root strands a batcher per render, forever). Nesting is
        // transform-transparent — pixi applies a bare root's own `localTransform` as
        // `options.transform`, and as a child that same transform is applied by the
        // scene-graph walk instead.
        this._wrapper.addChild(container);

        try {
            // no `frame` option: the Texture fallback in RenderTargetSystem.bind
            // already derives viewport AND projection from target.frame, and push()
            // clones any frame handed to it — pure waste on every compose
            renderer.render({ container: this._wrapper, target, clear: !slot });
        } finally {
            // the caller owns `container`'s lifetime; the wrapper never retains it
            this._wrapper.removeChildren();
        }
    }

    public reclaimTree(tree: Container): void {
        this._gpu.reclaimTree(tree);
    }

    public extract(
        source: Container | Texture,
        reductionScale?: number,
    ): Promise<ExtractedImage> {
        return extractHostImage(this, this.renderer, source, reductionScale);
    }

    public now(): number {
        return GetTickerTime();
    }

    /**
     * The enforcement behind `leaseScratch`, and the only always-true one available.
     * A compose whose colour attachment is page P may not bind P as a sampled texture:
     * `RenderTargetSystem` keys the attachment by `renderSurface.source` and `Batcher`
     * keys the binding by `texture._source`, so SOURCE identity is precisely the
     * failure condition — a WebGPU validation error (the pass is dropped, the frame is
     * garbage, `uncapturederror` feeds `GpuService._errorCount`) and an
     * undefined-behaviour feedback loop on WebGL.
     *
     * Dev only: it walks the composed tree once per slot compose, and a compose is a
     * per-avatar-repaint path.
     */
    private assertNoSelfSample(container: Container, target: Texture): void {
        const source = target.source;
        const stack: Container[] = [container];

        while (stack.length) {
            const node = stack.pop()!;
            const texture = (node as { texture?: Texture }).texture;

            if (texture && texture.source === source) {
                NitroLogger.error(
                    'StageAvatarRasterHost: an atlas compose samples its own page — ' +
                        'the target slot and a sprite in the tree share one ' +
                        'TextureSource. The intermediate was leased with leaseFrame ' +
                        'instead of leaseScratch.',
                );

                return;
            }

            for (const child of node.children) stack.push(child);
        }
    }

    private get renderer() {
        const renderer = this._gpu.renderer;

        if (!renderer) throw new Error('StageAvatarRasterHost: renderer unavailable');

        return renderer;
    }
}
