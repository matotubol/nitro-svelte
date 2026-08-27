import { Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

// swap-in asset manager: tests control when the 'room' collection "loads"
const managerState: { collection: unknown; assets: Map<string, { texture: Texture }> } = {
    collection: undefined,
    assets: new Map(),
};

vi.mock('#renderer/assets', () => ({
    GetAssetManager: () => ({
        getCollection: () => managerState.collection,
        getAsset: (name: string) => managerState.assets.get(name),
    }),
}));

const { PlaneMaterialAdapter } = await import('../scene/PlaneMaterialAdapter');
const { PLANE_TYPE } = await import('../scene/PlaneNode');

const wallTexture = new Texture();

const roomCollection = {
    data: {
        roomVisualization: {
            wallData: {
                planes: [{ id: '201', visualizations: [{ size: 64, allLayers: [{ materialId: 'm1', color: 0x123456 }] }] }],
                textures: [{ id: 'm1', bitmaps: [{ assetName: 'wallpaper_a' }] }],
            },
        },
    },
};

describe('PlaneMaterialAdapter material cache', () => {
    it('never caches the fallback of a missing room collection; heals once assets land', () => {
        const adapter = new PlaneMaterialAdapter();

        managerState.collection = undefined;
        managerState.assets.set('wallpaper_a', { texture: wallTexture });

        // pre-assets raster: white fallback served, but must NOT poison the cache
        expect(adapter.getMaterial('201', PLANE_TYPE.WALL, 64).texture).toBe(Texture.WHITE);

        managerState.collection = roomCollection;

        const material = adapter.getMaterial('201', PLANE_TYPE.WALL, 64);

        expect(material.texture).toBe(wallTexture);
        expect(material.color).toBe(0x123456);

        // resolved-from-collection materials stay cached (collection swap not re-read)
        managerState.collection = undefined;

        expect(adapter.getMaterial('201', PLANE_TYPE.WALL, 64).texture).toBe(wallTexture);
    });

    it('falls back to the default plane id within a loaded collection', () => {
        const adapter = new PlaneMaterialAdapter();

        managerState.collection = {
            data: {
                roomVisualization: {
                    wallData: {
                        planes: [{ id: 'default', visualizations: [{ size: 64, allLayers: [{ materialId: 'm1', color: 0xabcdef }] }] }],
                        textures: [{ id: 'm1', bitmaps: [{ assetName: 'wallpaper_a' }] }],
                    },
                },
            },
        };

        expect(adapter.getMaterial('9999', PLANE_TYPE.WALL, 64).color).toBe(0xabcdef);
    });
});
