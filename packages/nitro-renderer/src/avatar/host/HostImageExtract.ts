import type { ExtractedImage } from '@nitrodevco/nitro-api';
import type { Renderer, Texture } from 'pixi.js';
import { Container } from 'pixi.js';

import { TextureReadback } from '../../utils/TextureReadback';
import type { AvatarRasterHost } from './AvatarRasterHost';

/*
 * Shared implementation behind AvatarRasterHost.extract: a texture reads back
 * directly; a container renders into a host lease first (bounds-offset via a
 * throwaway wrapper), so no pixi generateTexture — and therefore no unpooled
 * RenderTexture and no extract-canvas churn — is ever involved.
 */
export const extractHostImage = async (
    host: AvatarRasterHost,
    renderer: Renderer,
    source: Container | Texture,
): Promise<ExtractedImage> => {
    if (!(source instanceof Container))
        return TextureReadback.readTextureImage(renderer, source);

    // world-space bounds: the source's own transform (composeCropped scales the root)
    // is part of what the caller sees and therefore part of what gets extracted
    const bounds = source.getBounds();
    const width = Math.max(1, Math.ceil(bounds.width));
    const height = Math.max(1, Math.ceil(bounds.height));
    const wrapper = new Container();

    wrapper.addChild(source);
    wrapper.position.set(-bounds.x, -bounds.y);

    // leaseScratch, never leaseFrame. Two reasons: the container can hold an atlas slot
    // (composeCropped's tree carries the h_50 resample sprite), and the size is derived
    // from measured bounds, so a coincidental canonical hit would mint a whole 16.8 MB
    // page for one readback. The lease is the last thing before the try (leak rule 1).
    const handle = host.leaseScratch(width, height);

    try {
        host.render(wrapper, handle.texture);

        return await TextureReadback.readTextureImage(renderer, handle.texture);
    } finally {
        // detach the caller's tree before the wrapper dies; its lifetime stays theirs
        wrapper.removeChild(source);
        host.reclaimTree(wrapper);
        handle.release();
    }
};
