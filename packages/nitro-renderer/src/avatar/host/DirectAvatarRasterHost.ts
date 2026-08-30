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
    public lease(width: number, height: number): AvatarTextureHandle {
        return new DirectTextureHandle(
            TexturePool.createRenderTexture(Math.max(1, width), Math.max(1, height))!,
        );
    }

    public render(container: Container, target: RenderTexture): void {
        SubmitTally.note();
        RequireRenderer().render({ container, target, clear: true });
    }

    public reclaimTree(tree: Container): void {
        // headless/request-scoped: immediate destroy is the legacy-safe path here
        tree.destroy({ children: true });
    }

    public extract(source: Container | Texture): Promise<ExtractedImage> {
        return extractHostImage(this, RequireRenderer(), source);
    }

    public now(): number {
        return GetTickerTime();
    }
}
