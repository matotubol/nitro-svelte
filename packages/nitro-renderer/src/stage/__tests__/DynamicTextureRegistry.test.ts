import type { IGraphicAssetCollection } from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';
import { RenderTexture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { DynamicTextureRegistry } from '../adapters/DynamicTextureRegistry';
import { GpuService } from '../gpu/GpuService';

const makeBase = () => {
    // the mock is returned beside the collection so assertions never read the
    // interface method unbound
    const removeReference = vi.fn();

    const base = {
        getAsset: vi.fn(() => undefined),
        getTexture: vi.fn(() => undefined),
        addReference: vi.fn(),
        removeReference,
    } as unknown as IGraphicAssetCollection;

    return { base, removeReference };
};

// a shared (asset-manager) texture: destroying it would throw, proving we never do
const makeSharedTexture = (): Texture =>
    ({ width: 8, height: 8 }) as unknown as Texture;

describe('DynamicTextureRegistry', () => {
    it('keys entries per object: same-name writes never clobber each other', () => {
        const gpu = new GpuService();
        const registry = new DynamicTextureRegistry(gpu);
        const { base } = makeBase();
        const shimA = registry.wrap(base, 1);
        const shimB = registry.wrap(base, 2);
        const texture = makeSharedTexture();

        shimA.addAsset('http://x/ad.png_0', texture, 0, 0, false, false, false, true);
        shimB.addAsset('http://x/ad.png_0', texture, 0, 0, false, false, false, true);

        expect(registry.size).toBe(2);
        expect(shimA.getAsset('http://x/ad.png_0')).not.toBe(
            shimB.getAsset('http://x/ad.png_0'),
        );

        shimA.disposeAsset('http://x/ad.png_0');
        gpu.flushFrame();

        // A's entry gone (falls through to the empty base), B's untouched
        expect(shimA.getAsset('http://x/ad.png_0')).toBeUndefined();
        expect(shimB.getAsset('http://x/ad.png_0')).toBeDefined();
        expect(registry.size).toBe(1);
    });

    it('owns generated RenderTextures (reclaim-destroyed) but never shared textures', () => {
        const gpu = new GpuService();
        const registry = new DynamicTextureRegistry(gpu);
        const shim = registry.wrap(makeBase().base, 1);
        const owned = RenderTexture.create({ width: 4, height: 4 });
        const shared = makeSharedTexture();

        shim.addAsset('thumb_64', owned, 0, 0, false, false, false, true);
        shim.addAsset('shared_0', shared, 0, 0, false, false, false, true);

        registry.releaseObject(1);

        // reclaim is double-buffered: nothing dies in the frame it was queued
        expect(owned.destroyed).toBe(false);

        gpu.flushFrame();

        expect(owned.destroyed).toBe(false);

        gpu.flushFrame();

        expect(owned.destroyed).toBe(true);
        expect(registry.size).toBe(0);
    });

    it('teardown releases dynamics and returns the base collection reference once', () => {
        const gpu = new GpuService();
        const registry = new DynamicTextureRegistry(gpu);
        const { base, removeReference } = makeBase();
        const shim = registry.wrap(base, 7);

        shim.addAsset('a_0', makeSharedTexture(), 0, 0, false, false, false, true);
        shim.addReference();

        shim.teardown();
        shim.teardown();

        expect(registry.size).toBe(0);
        expect(removeReference).toHaveBeenCalledTimes(1);
    });

    it('replace=false keeps the existing entry, replace=true swaps it', () => {
        const gpu = new GpuService();
        const registry = new DynamicTextureRegistry(gpu);
        const shim = registry.wrap(makeBase().base, 1);
        const first = makeSharedTexture();
        const second = makeSharedTexture();

        shim.addAsset('name', first, 0, 0, false, false, false, true);

        expect(
            shim.addAsset('name', second, 0, 0, false, false, false, false),
        ).toBeUndefined();
        expect(shim.getTexture('name')).toBe(first);

        shim.addAsset('name', second, 0, 0, false, false, false, true);

        expect(shim.getTexture('name')).toBe(second);
        expect(registry.size).toBe(1);
    });
});
