import type { ExtractedImage } from '@nitrodevco/nitro-api';
import type { Container, RenderTexture, Texture } from 'pixi.js';

// Refcounted handle for a composed avatar texture; the avatar system owns the lifetime.
export interface AvatarTextureHandle {
    readonly texture: RenderTexture;
    readonly alive: boolean;
    retain(): AvatarTextureHandle;
    release(): void;
}

// Raster services the avatar imaging layer depends on, injected so the client can back
// them with the stage GpuService while nitro-imager keeps a direct renderer+pool backend.
export interface AvatarRasterHost {
    // leased target may hold stale pixels; every user renders with clear before display
    lease(width: number, height: number): AvatarTextureHandle;
    // synchronous render: callers read the target in the same frame
    render(container: Container, target: RenderTexture): void;
    // destroy a detached throwaway scene tree; shared textures are never destroyed by this
    reclaimTree(tree: Container): void;
    // GPU -> data URL through TextureReadback; never pixi's extract surface
    extract(source: Container | Texture): Promise<ExtractedImage>;
    now(): number;
}
