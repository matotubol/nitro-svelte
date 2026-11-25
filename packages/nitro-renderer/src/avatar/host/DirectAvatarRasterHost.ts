import type { ExtractedImage } from '@nitrodevco/nitro-api';
import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Container, RenderTexture, Texture } from 'pixi.js';

import { RequireRenderer } from '../../utils/GetRenderer';
import { GetTickerTime } from '../../utils/GetTickerTime';
import { SubmitTally } from '../../utils/SubmitTally';
import { TexturePool } from '../../utils/TexturePool';
import type { AvatarRasterHost, AvatarTextureHandle } from './AvatarRasterHost';
import { extractHostImage } from './HostImageExtract';

class DirectTextureHandle implements AvatarTextureHandle {
    private _texture: RenderTexture;
    private _refs = 1;

    constructor(texture: RenderTexture) {
        this._texture = texture;
    }

    public get texture(): RenderTexture {
        return this._texture;
    }

    public get alive(): boolean {
        return this._refs > 0 && !this._texture.destroyed;
    }

    public retain(): AvatarTextureHandle {
        if (this._refs <= 0)
            NitroLogger.warn('[AvatarRasterHost] retain after final release');
        else this._refs++;

        return this;
    }

    public release(): void {
        if (this._refs <= 0) {
            NitroLogger.warn('[AvatarRasterHost] double release');

            return;
        }

        if (--this._refs === 0 && !this._texture.destroyed)
            TexturePool.releaseTexture(this._texture);
    }
}

// Default backend: TexturePool + shared renderer, matching the pre-host behavior.
// nitro-imager and other headless consumers run on this without any wiring.
export class DirectAvatarRasterHost implements AvatarRasterHost {
    // The frame/scratch distinction is interface-level, not backend-level: this backend
    // has one pool and no atlas, so both collapse onto it. Neither is dead surface —
    // the imager genuinely calls both (AvatarImage's composed frame, and
    // HostImageExtract's readback target).
    public leaseFrame(width: number, height: number): AvatarTextureHandle {
        return this.leaseFromPool(width, height);
    }

    public leaseScratch(width: number, height: number): AvatarTextureHandle {
        return this.leaseFromPool(width, height);
    }

    /**
     * `clear: true` — a whole-attachment wipe on both backends — is correct here
     * because no AtlasArena slot can reach this host: `TexturePool.createRenderTexture`
     * is the only source of its targets, and the atlas lives behind
     * `StageAvatarRasterHost`, which nitro-imager never installs.
     *
     * That is STRUCTURAL, NOT ENFORCED, and this comment says so rather than asserting
     * it: `target` is typed `Texture`, so a caller that leased from the global host
     * (`GetAvatarRasterHost()`, possibly the stage host) and rendered through a stored
     * Direct host would type-check and wipe a 2048² page. It holds today only because
     * every one of the five avatar call sites leases and renders through the SAME host
     * object. Enforcing it here would mean importing the stage-owned slot brand into
     * `avatar/`, which is exactly the dependency `AvatarRasterHost` exists to prevent;
     * the enforcement that does exist is the `leaseFrame`/`leaseScratch` routing and
     * `StageAvatarRasterHost.assertNoSelfSample`.
     */
    public render(container: Container, target: Texture): void {
        // Accessor FIRST, tally SECOND, matching `StageAvatarRasterHost.render`:
        // `RequireRenderer` throws while the module slot is empty (every headless
        // path, and the whole window after a failed restart), and a submit noted
        // above it counts work that never reached a device.
        const renderer = RequireRenderer();

        SubmitTally.note();
        renderer.render({ container, target, clear: true });
    }

    public reclaimTree(tree: Container): void {
        // headless/request-scoped: immediate destroy is the legacy-safe path here
        tree.destroy({ children: true });
    }

    public extract(
        source: Container | Texture,
        reductionScale?: number,
    ): Promise<ExtractedImage> {
        return extractHostImage(this, RequireRenderer(), source, reductionScale);
    }

    public now(): number {
        return GetTickerTime();
    }

    private leaseFromPool(width: number, height: number): AvatarTextureHandle {
        return new DirectTextureHandle(
            TexturePool.createRenderTexture(Math.max(1, width), Math.max(1, height))!,
        );
    }
}
