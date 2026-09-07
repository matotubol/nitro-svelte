import { Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

// swap-in asset manager: tests control when the 'room' collection "loads"
const managerState: { collection: unknown; assets: Map<string, { texture: Texture }> } =
    {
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
                planes: [
                    {
                        id: '201',
                        visualizations: [
                            {
                                size: 64,
                                allLayers: [{ materialId: 'm1', color: 0x123456 }],
                            },
                        ],
                    },
                ],
                textures: [{ id: 'm1', bitmaps: [{ assetName: 'wallpaper_a' }] }],
            },
        },
    },
};

describe('PlaneMaterialAdapter material cache', () => {
    it('detects motion after late room assets arrive and preserves cloud speeds', () => {
        const adapter = new PlaneMaterialAdapter();
        managerState.collection = undefined;
        expect(adapter.isLandscapeAnimated('1.3', 64)).toBe(false);
        managerState.assets.set('cloud', { texture: wallTexture });
        managerState.collection = {
            data: {
                roomVisualization: {
                    landscapeData: {
                        planes: [
                            {
                                id: '1.3',
                                animatedVisualization: [
                                    {
                                        size: 64,
                                        allLayers: [
                                            {
                                                items: [
                                                    {
                                                        assetId: 'cloud',
                                                        x: '25%',
                                                        y: '50%',
                                                        speedX: 0.2,
                                                        speedY: -0.1,
                                                    },
                                                ],
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                    },
                },
            },
        };
        expect(adapter.isLandscapeAnimated('1.3', 64)).toBe(true);
        expect(adapter.isLandscapeAnimated('1.3', 32)).toBe(false);
        expect(adapter.getLandscapeLayers('1.3', 64, 0)[0].items?.[0]).toMatchObject({
            x: 0.25,
            y: 0.5,
            speedX: 0.2,
            speedY: -0.1,
        });
        // A replacement collection must not inherit the old motion metadata.
        managerState.collection = { data: {} };
        expect(adapter.isLandscapeAnimated('1.3', 64)).toBe(false);
    });
    it('resolves landscape layers through material columns and directional texture frames', () => {
        const foreground = new Texture();
        managerState.assets.set('sky', { texture: wallTexture });
        managerState.assets.set('terrain', { texture: foreground });
        managerState.collection = {
            data: {
                roomVisualization: {
                    landscapeData: {
                        planes: [
                            {
                                id: '1.3',
                                animatedVisualization: [
                                    {
                                        size: 64,
                                        allLayers: [
                                            { materialId: 'background' },
                                            {
                                                materialId: 'foreground',
                                                align: 'bottom',
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                        materials: [
                            {
                                id: 'background',
                                matrices: [
                                    {
                                        columns: [
                                            { cells: [{ textureId: 'skyTexture' }] },
                                        ],
                                    },
                                ],
                            },
                            {
                                id: 'foreground',
                                matrices: [
                                    {
                                        normalMinX: 0,
                                        columns: [
                                            {
                                                cells: [
                                                    { textureId: 'terrainTexture' },
                                                ],
                                            },
                                        ],
                                    },
                                ],
                            },
                        ],
                        textures: [
                            { id: 'skyTexture', bitmaps: [{ assetName: 'sky' }] },
                            {
                                id: 'terrainTexture',
                                bitmaps: [
                                    { assetName: 'terrain', normalMinX: 0 },
                                    { assetName: 'missing', normalMaxX: -1 },
                                ],
                            },
                        ],
                    },
                },
            },
        };
        const layers = new PlaneMaterialAdapter().getLandscapeLayers('1.3', 64, 1);
        expect(layers.map(layer => layer.columns[0][0])).toEqual([
            wallTexture,
            foreground,
        ]);
        expect(layers[1].bottom).toBe(true);
    });
    it('never caches the fallback of a missing room collection; heals once assets land', () => {
        const adapter = new PlaneMaterialAdapter();

        managerState.collection = undefined;
        managerState.assets.set('wallpaper_a', { texture: wallTexture });

        // pre-assets raster: white fallback served, but must NOT poison the cache
        expect(adapter.getMaterial('201', PLANE_TYPE.WALL, 64).texture).toBe(
            Texture.WHITE,
        );

        managerState.collection = roomCollection;

        const material = adapter.getMaterial('201', PLANE_TYPE.WALL, 64);

        expect(material.texture).toBe(wallTexture);
        expect(material.color).toBe(0x123456);

        // resolved-from-collection materials stay cached (collection swap not re-read)
        managerState.collection = undefined;

        expect(adapter.getMaterial('201', PLANE_TYPE.WALL, 64).texture).toBe(
            wallTexture,
        );
    });

    it('falls back to the default plane id within a loaded collection', () => {
        const adapter = new PlaneMaterialAdapter();

        managerState.collection = {
            data: {
                roomVisualization: {
                    wallData: {
                        planes: [
                            {
                                id: 'default',
                                visualizations: [
                                    {
                                        size: 64,
                                        allLayers: [
                                            { materialId: 'm1', color: 0xabcdef },
                                        ],
                                    },
                                ],
                            },
                        ],
                        textures: [
                            { id: 'm1', bitmaps: [{ assetName: 'wallpaper_a' }] },
                        ],
                    },
                },
            },
        };

        expect(adapter.getMaterial('9999', PLANE_TYPE.WALL, 64).color).toBe(0xabcdef);
    });
});
