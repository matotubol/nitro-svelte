import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Container, ImageLike, RenderTexture, Texture } from 'pixi.js';

import { GetRenderer } from '../../utils/GetRenderer';
import { GetTickerTime } from '../../utils/GetTickerTime';
import { TexturePool } from '../../utils/TexturePool';
import type { AvatarRasterHost, AvatarTextureHandle } from './AvatarRasterHost';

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
        return (this._refs > 0) && !this._texture.destroyed;
    }

    public retain(): AvatarTextureHandle {
        if (this._refs <= 0) NitroLogger.warn('[AvatarRasterHost] retain after final release');
        else this._refs++;

        return this;
    }

    public release(): void {
        if (this._refs <= 0) {
            NitroLogger.warn('[AvatarRasterHost] double release');

            return;
        }

        if ((--this._refs === 0) && !this._texture.destroyed) TexturePool.releaseTexture(this._texture);
    }
}

// Default backend: TexturePool + shared renderer, matching the pre-host behavior.
// nitro-imager and other headless consumers run on this without any wiring.
export class DirectAvatarRasterHost implements AvatarRasterHost {
    public lease(width: number, height: number): AvatarTextureHandle {
        return new DirectTextureHandle(TexturePool.createRenderTexture(Math.max(1, width), Math.max(1, height))!);
    }

    public render(container: Container, target: RenderTexture): void {
        GetRenderer().render({ container, target, clear: true });
    }

    public reclaimTree(tree: Container): void {
        // headless/request-scoped: immediate destroy is the legacy-safe path here
        tree.destroy({ children: true });
    }

    public extractImage(source: Container | Texture): Promise<ImageLike> {
        return GetRenderer().extract.image(source);
    }

    public extractBase64(source: Container | Texture): Promise<string> {
        return GetRenderer().extract.base64(source);
    }

    public now(): number {
        return GetTickerTime();
    }
}
