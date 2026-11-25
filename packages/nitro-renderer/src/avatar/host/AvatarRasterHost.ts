import type { ExtractedImage } from '@nitrodevco/nitro-api';
import type { Container, Texture } from 'pixi.js';

// Refcounted handle for a composed avatar texture; the avatar system owns the lifetime.
export interface AvatarTextureHandle {
    // Texture, not RenderTexture: a StageAvatarRasterHost lease can be an AtlasArena
    // slot — a plain Texture over a shared page source with a gutter-inset frame — and
    // the whole point of the atlas is that consumers cannot tell the difference.
    readonly texture: Texture;
    readonly alive: boolean;
    retain(): AvatarTextureHandle;
    release(): void;
}

// Raster services the avatar imaging layer depends on, injected so the client can back
// them with the stage GpuService while nitro-imager keeps a direct renderer+pool backend.
export interface AvatarRasterHost {
    /**
     * THE composed avatar frame: one of the canonical geometry sizes, displayed and
     * hit-tested as-is. May be an AtlasArena slot — a sub-rect of a 2048x2048 page
     * shared with ~300 other live frames — so the caller must never sprite the result
     * into a tree that is then rendered into another host target. The batcher binds by
     * TextureSource (`Batcher.break` reads `texture._source`) while the page is
     * simultaneously the colour attachment (`RenderTargetSystem` keys the render target
     * by `renderSurface.source`), which is a validation error on WebGPU and an
     * undefined-behaviour feedback loop on WebGL.
     *
     * The leased target may hold stale pixels; every user renders before display.
     */
    leaseFrame(width: number, height: number): AvatarTextureHandle;
    /**
     * A scratch target that will be SAMPLED into a later compose, or read back and
     * dropped. NEVER an atlas slot — that is the whole reason this method is separate
     * from `leaseFrame`, and it is what upholds the invariant stated in AtlasArena's
     * header. Route every intermediate here even when its size looks non-canonical:
     * resample and extract sizes are computed from measured bounds, so "not canonical"
     * is an arithmetic accident, not a guarantee.
     */
    leaseScratch(width: number, height: number): AvatarTextureHandle;
    // synchronous render: callers read the target in the same frame
    render(container: Container, target: Texture): void;
    // destroy a detached throwaway scene tree; shared textures are never destroyed by this
    reclaimTree(tree: Container): void;
    // GPU -> data URL through TextureReadback; never pixi's extract surface
    extract(
        source: Container | Texture,
        reductionScale?: number,
    ): Promise<ExtractedImage>;
    now(): number;
}
