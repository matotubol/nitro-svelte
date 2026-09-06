import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Container, GenerateTextureOptions, TextureSource } from 'pixi.js';
import {
    getCanvasTexture,
    hasCachedCanvasTexture,
    ImageSource,
    Matrix,
    RenderTexture,
    Texture,
} from 'pixi.js';

// the ONE accepted utils->stage import: eviction ordering must sit in the one primitive
// every texture death routes through, and the patched cache's control surface is
// lint-fenced into that file (see CLAUDE.md texture-death prose). The atlas-slot brand
// used to be a second such import, back from stage/gpu/AtlasArena — a bidirectional
// cycle, since AtlasArena imports this file; it now lives in the AtlasSlotBrand leaf.
import { BatchGroupCacheControl } from '../stage/gpu/BatchGroupCacheControl';
import { isAtlasSlotTexture } from './AtlasSlotBrand';
import { RequireRenderer } from './GetRenderer';
import { IS_DEV } from './IsDev';
import { SubmitTally } from './SubmitTally';
import { TextureDeathAudit } from './TextureDeathAudit';

export class TextureUtils {
    public static generateTexture(options: GenerateTextureOptions | Container) {
        return this.getRenderer().textureGenerator.generateTexture(options);
    }

    // decode without Assets/data-URIs (those cache the base64 string forever); the
    // bitmap stays on source.resource — hitmaps and palette remaps read CPU pixels there
    public static async createPngTexture(
        bytes: ArrayBuffer | Uint8Array,
    ): Promise<Texture> {
        return this.createImageTexture(bytes);
    }

    public static async createImageTexture(
        bytes: ArrayBuffer | Uint8Array,
        mimeType: string = 'image/png',
    ): Promise<Texture> {
        const resource = await createImageBitmap(
            new Blob([bytes as BlobPart], { type: mimeType }),
        );
        let source: ImageSource | undefined;
        try {
            source = new ImageSource({ resource });
            return new Texture({ source });
        } catch (error) {
            if (source) this.destroySource(source);
            resource.close();
            throw error;
        }
    }

    // The third of the repo's four RenderTexture factories (TextureArena's pooled
    // default, TexturePool's imager pool and AtlasArena's page factory are the
    // others), and it states
    // `autoGarbageCollect: false` for the same reason they do rather than inheriting
    // TextureSource.defaultOptions: pixi's texture GC calls `unload()`, not `destroy()`,
    // so a GC-eligible render target that nothing redraws comes back BLANK with no
    // error and no failing gate. Every target minted here is written once and owned by
    // its creator's dispose path (that is what the `renderTextureCreate` lint says),
    // which is precisely the population the GC must never touch.
    public static createRenderTexture(width: number, height: number) {
        if (width < 0 || height < 0) return undefined;

        return RenderTexture.create({ width, height, autoGarbageCollect: false });
    }

    public static createAndWriteRenderTexture(
        width: number,
        height: number,
        container: Container,
        transform: Matrix | undefined = undefined,
    ): Texture | undefined {
        const renderTexture = this.createRenderTexture(width, height);

        if (renderTexture) {
            return this.writeToTexture(container, renderTexture, true, transform);
        }

        return renderTexture;
    }

    public static writeToTexture(
        container: Container,
        target: Texture,
        clear: boolean = true,
        transform: Matrix | undefined = undefined,
    ): Texture {
        if (container && target) {
            // Accessor FIRST, tally SECOND, exactly as `StageAvatarRasterHost.render`
            // does it. `getRenderer` is `RequireRenderer`, which THROWS while the
            // module slot is empty — the whole window after a failed restart, and
            // every headless/imager path — so noting above it counts a submit that
            // never reached a device. `AtlasArena`'s page clear is the site that made
            // this reachable rather than theoretical: it calls this method inside a
            // `try` and swallows the throw, so a sick generation would inflate
            // `submits` once per mint attempt with nothing drawn.
            const renderer = this.getRenderer();

            SubmitTally.note();
            renderer.render({
                container,
                target,
                clear,
                transform,
            });
        }

        return target;
    }

    public static renderToCanvas(
        container: Container,
        canvas: HTMLCanvasElement,
        clear: boolean = true,
    ): Texture {
        // `transparent` defaults to false, which makes the WebGPU adaptor composite the
        // canvas with alphaMode 'opaque' - every cleared pixel then reads back as black
        // instead of showing the page through it. Preview canvases are drawn over UI, so
        // they have to opt in. Cached per canvas, so this only applies on first render.
        const target = getCanvasTexture(canvas, { transparent: true });
        const width = Math.max(1, canvas.width);
        const height = Math.max(1, canvas.height);

        if (
            target.source.pixelWidth !== width ||
            target.source.pixelHeight !== height
        ) {
            target.source.resize(width, height, 1);
        }

        return this.writeToTexture(container, target, clear);
    }

    public static releaseCanvas(canvas: HTMLCanvasElement): void {
        if (!hasCachedCanvasTexture(canvas)) return;

        this.destroyTexture(getCanvasTexture(canvas));
    }

    // The ONE way a texture dies while a renderer lives (see CLAUDE.md "pixi facts").
    // Cached batch BindGroups hold a 'change' listener on each member source and
    // style — that listener chain is pixi's ONLY self-repair channel ('change' ->
    // group re-key -> cache miss -> loud fail-fast on a destroyed member) and is
    // never severed here. Instead the dying source's cached groups are genuinely
    // destroyed FIRST (evictBySource), which makes a sanctioned death warn-free and
    // leaves any remaining "[BindGroup] ... destroyed while still bound to a shader"
    // warn a TRUE positive for the destroy-while-displayed bug class. Every death is
    // recorded in the TextureDeathAudit ring, and in dev the displayed-probe names
    // the sprite-record owner of a texture reaching this call while still on screen.
    // TextureDestroy.test.ts pins the fix against pixi upgrades.
    //
    // The three steps are ordered, and each boundary is load-bearing:
    //   probe -> slot refusal -> evict + record + destroy.
    public static destroyTexture(texture: Texture | undefined | null): void {
        if (!texture || texture.destroyed) return;

        // ABOVE the refusal. The probe is a read-only diagnostic that names the ONE
        // owner of a texture reaching this call while still on screen, and a refused
        // slot is precisely the case worth naming — a stray destroy attempt on a live
        // avatar frame. Refusing first made the probe unreachable for every atlas
        // texture, which left RoomStage.findDisplayedTexture's slot handling dead by
        // construction and its one reachable case (a dying PAGE) answered backwards.
        TextureDeathAudit.probeDisplayed(texture);

        // The one place in the repo where a single wrong call is catastrophic rather
        // than local: an atlas slot's source is a shared 2048x2048 page, so
        // `destroy(true)` here would kill ~300 live avatar frames and the page's
        // RenderTarget at once. Slots are owned by AtlasArena and released through
        // their lease; nothing else may end their life. One WeakSet lookup on a path
        // that already does two map lookups.
        //
        // BELOW the probe but strictly ABOVE evictBySource: the page source is not
        // dying, and evicting its cached batch groups would throw away exactly the
        // identity collapse the atlas exists to create.
        if (isAtlasSlotTexture(texture)) {
            // dev-gated like every other diagnostic in this call. In production a stray
            // caller would log once per attempt, unrated, on a path hit per frame in the
            // very case the refusal guards — the refusal itself is what protects the
            // page, and it runs in both builds.
            if (IS_DEV)
                NitroLogger.error(
                    'TextureUtils: refused to destroy an AtlasArena slot texture; release its lease instead',
                );

            return;
        }

        BatchGroupCacheControl.evictBySource(texture.source);
        TextureDeathAudit.record(texture.source);
        texture.destroy(true);
    }

    /**
     * Retire a texture whose DEVICE is gone, for the one case its owner cannot reach
     * the holder: `AtlasArena.invalidateAll` and `TextureArena.invalidateAll`, and
     * nothing else (lint fences it to those two files).
     *
     * "The GPU objects died with the device, so drop the references" is true only of
     * the references the arena itself holds. A slot `Texture` still parked on a sprite
     * is not one: `FurnitureMannequinVisualization.getTexture` puts a composed 90x130
     * frame into a FURNITURE sprite record that re-fetches only on an object/model/
     * animation change, and `AvatarImage.getImage`'s unchanged-early-return hands the
     * same object to every other non-animating holder. Its `_source` still points at
     * the dead 2048² page, and pixi checks `destroyed` NOWHERE on the bind path — so
     * the first frame on the NEW device reaches `GpuTextureSystem.initSource`, finds no
     * `_gpuData[renderer.uid]` (that hash is keyed by RENDERER uid), and allocates a
     * fresh 16 MiB page: one the arena no longer references, `atlas.bytes` cannot see,
     * `destroyTexture` refuses (the slot brand is not generation-scoped) and pixi's GC
     * will never unload, because `GCSystem` skips `autoGarbageCollect: false` in BOTH
     * of its sweeps. Permanent, untracked, once per restart per stale holder.
     *
     * So the source is SHRUNK before it is abandoned. 1x1 is the whole of what an
     * unreachable holder can cost, and it is idempotent, which is what lets the atlas
     * call this once per slot over ONE shared page source. The `destroy(false)` then
     * detaches this view's `'resize'` listener, so the orphan dies with its last holder
     * instead of being retained by its own emitter, and marks the corpse plainly dead
     * for anything that asks. `destroy(true)` is NOT an option here: it nulls `_source`,
     * and `Batcher.break` reads `texture._source.uid` unconditionally, so a stale sprite
     * would throw on the first frame after every restart.
     *
     * WHAT MAKES THE SHRINK SAFE IS CALL ORDERING IN `GpuService.restart`, and nothing
     * in this method. `resize` is not an inert JS write: a managed source emits
     * `'resize'` into `GpuTextureSystem.onSourceResize` (node_modules/pixi.js/lib/
     * rendering/renderers/gpu/texture/GpuTextureSystem.mjs:138-148), which calls
     * `gpuData.destroy()` on the 2048² GPUTexture, nulls that source's entry in
     * `_bindGroupHash` and re-inits at 1x1 — and into `RenderTarget.onSourceResize`
     * (RenderTarget.mjs:151-153). The device is not always already dead when this runs:
     * the auto-restart-on-`uncapturederror` path reaches here with a WORKING device, so
     * the GPU destroy really happens, on a source the cached batch bind groups still
     * reference at that instant. That is the evict-before-destroy rule reached through
     * pixi's own listener chain instead of through `destroyTexture`, which is why the
     * `sourceDestroy` lint rule cannot see it. Two lines in `GpuService.restart` are the
     * whole of the safety, and both are ordering: `GpuService.restart` calls
     * `pauseFrames()` BEFORE either `invalidateAll`, so no draw can bind anything
     * inside the window; and `GpuService.destroyRenderer` runs strictly AFTER them, so
     * its `BatchGroupCacheControl.clear()` evicts every group that was holding the
     * shrunken source. (Symbols, not line numbers: the citations here were written
     * against a pre-edit file once already and landed on the wrong lines.) Move the
     * retires above the pause, or below the destroy, and this becomes a
     * destroy-while-bound with no signal — so the order is pinned rather than merely
     * asserted, by GpuRestart.test.ts's 'retires the atlas inside the paused window,
     * before the batch-group clear'.
     *
     * These deaths deliberately do NOT enter `TextureDeathAudit` — and this clause
     * alone is an argument for an ABSENCE, not an enforced invariant: adding
     * `TextureDeathAudit.record(source)` below leaves the suite green, because the
     * consequence is diagnostic-only ring-wrap rather than a leak. One atlas retire is
     * ~315 slot `Texture`s plus the page's own, over a single source: `record` would
     * wrap the 64-entry ring inside that one call and erase every real death the
     * post-mortem exists to preserve — the argument `recordSlotDeath` already makes for
     * ordinary slot releases, here as one burst instead of a stream. A generation's
     * retire is one event with one cause, not 316 independent ones, and it is already
     * observable as `atlas.pages` and `atlas.bytes` going to 0.
     */
    public static retireLostTexture(texture: Texture): void {
        if (texture.destroyed) return;

        const source = texture.source;

        texture.destroy(false);
        source.resize(1, 1, 1);
    }

    public static destroySource(source: TextureSource | undefined | null): void {
        if (!source || source.destroyed) return;

        BatchGroupCacheControl.evictBySource(source);
        TextureDeathAudit.record(source);
        source.destroy();
    }

    public static makeWhiteTransparent(texture: Texture) {
        if (!texture) return texture;

        const frame = texture.frame;
        const canvas = document.createElement('canvas');

        canvas.width = frame.width;
        canvas.height = frame.height;

        const ctx = canvas.getContext('2d');

        if (!ctx) return texture;

        ctx.drawImage(
            texture.source.resource,
            frame.x,
            frame.y,
            frame.width,
            frame.height,
            0,
            0,
            frame.width,
            frame.height,
        );

        const imageData = ctx.getImageData(0, 0, frame.width, frame.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
            const r = data[i],
                g = data[i + 1],
                b = data[i + 2];
            const luminance = (r + g + b) / 3;

            data[i + 3] = 255 - luminance;
        }

        ctx.putImageData(imageData, 0, 0);

        // skipCache: pixi's global Cache keys by the canvas object, and this canvas is
        // freshly created per call — cached entries would accumulate and outlive owners
        return Texture.from(canvas, true);
    }

    public static getRenderer() {
        return RequireRenderer();
    }
}
