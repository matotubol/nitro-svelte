import { NitroLogger } from '@nitrodevco/nitro-api';
import { RenderTexture } from 'pixi.js';

import { DeferredGpuDisposal } from './DeferredGpuDisposal';
import { GetTicker } from './GetTicker';
import { TextureUtils } from './TextureUtils';

export class TexturePool {
    private static _texturePool: Record<number, Record<number, RenderTexture[]>> = {};
    private static _pooled: Set<RenderTexture> = new Set();
    private static _totalTextures: number = 0;
    private static _runCount: number = 0;
    private static _maxIdle: number = 3600;
    private static _checkInterval: number = 600;
    private static _framesSinceCheck: number = 0;
    private static _tickerFn: (() => void) | null = null;

    public static startAutoCleanup(): void {
        if (this._tickerFn) return;

        this._tickerFn = () => {
            this._runCount++;
            this._framesSinceCheck++;

            if (this._framesSinceCheck >= this._checkInterval) {
                this._framesSinceCheck = 0;
                this.cleanUpTextures();
            }
        };

        GetTicker().add(this._tickerFn);
    }

    public static stopAutoCleanup(): void {
        if (!this._tickerFn) return;

        GetTicker().remove(this._tickerFn);
        this._tickerFn = null;
    }

    public static createRenderTexture(
        width: number,
        height: number,
    ): RenderTexture | undefined {
        if (!this._texturePool[width]) this._texturePool[width] = {};

        if (!this._texturePool[width][height]) this._texturePool[width][height] = [];

        const textures = this._texturePool[width][height];

        while (textures.length > 0) {
            const texture = textures.shift();

            if (!texture) continue;

            this._pooled.delete(texture);
            this._totalTextures--;

            if (texture.destroyed) continue;

            return texture;
        }

        // The fourth of the repo's four RenderTexture factories (TextureArena's pooled
        // default, TextureUtils.createRenderTexture and AtlasArena's page factory are
        // the others), and it states `autoGarbageCollect: false` for the same reason
        // they do rather than inheriting TextureSource.defaultOptions: pixi's texture
        // GC calls `unload()`, not `destroy()`, so a GC-eligible render target that
        // nothing redraws comes back BLANK with no error and no failing gate. This pool
        // is the owner — a pooled target sits idle by design between a release and its
        // next lease, which is precisely the population pixi's GC targets, and the
        // pool's own idle sweep (`cleanUpTextures`) is the release path that replaces
        // it. `DirectAvatarRasterHost` is the sole production caller, so every imager
        // and pre-stage avatar frame is minted here.
        return RenderTexture.create({ width, height, autoGarbageCollect: false });
    }

    public static releaseTexture(texture: RenderTexture): void {
        // self-arming: only the imager ever calls startAutoCleanup explicitly, and a
        // pool that holds textures with no evictor running keeps them forever (the
        // browser reaches this through any pre-stage DirectAvatarRasterHost render)
        this.startAutoCleanup();

        if (this._pooled.has(texture)) {
            NitroLogger.warn('[TexturePool] Ignoring double release of pooled texture');

            return;
        }

        if (texture.destroyed) {
            NitroLogger.warn('[TexturePool] Ignoring release of destroyed texture');

            return;
        }

        const width = texture.width;
        const height = texture.height;

        if (!this._texturePool[width]) this._texturePool[width] = {};

        if (!this._texturePool[width][height]) this._texturePool[width][height] = [];

        texture.source.label = '';

        (texture.source as unknown as { _touched: number })._touched = this._runCount;

        this._texturePool[width][height].push(texture);

        this._pooled.add(texture);

        this._totalTextures++;
    }

    public static cleanUpTextures(): void {
        if (!this._totalTextures) return;

        for (const width in this._texturePool) {
            for (const height in this._texturePool[width]) {
                const textures = this._texturePool[width][height];

                for (let i = textures.length - 1; i >= 0; i--) {
                    const texture = textures[i];
                    const source = texture.source;

                    if (texture.destroyed || source.destroyed) {
                        textures.splice(i, 1);

                        this._pooled.delete(texture);

                        this._totalTextures--;

                        continue;
                    }

                    const touchCount = (source as unknown as { _touched: number })
                        ._touched;

                    if (
                        touchCount > -1 &&
                        this._runCount - touchCount > this._maxIdle
                    ) {
                        textures.splice(i, 1);

                        this._pooled.delete(texture);

                        DeferredGpuDisposal.defer(() => {
                            TextureUtils.destroyTexture(texture);
                        });

                        this._totalTextures--;

                        NitroLogger.log(
                            `[TexturePool] Destroyed idle texture: ${width}x${height}`,
                        );
                    }
                }

                if (textures.length === 0) delete this._texturePool[width][height];
            }

            if (Object.keys(this._texturePool[width]).length === 0)
                delete this._texturePool[width];
        }
    }
}
