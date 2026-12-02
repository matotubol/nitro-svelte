import type { IAssetData } from '@nitrodevco/nitro-api';
import type { Texture, TextureSource } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { AssetManager } from '../../assets/AssetManager';
import { GraphicAssetCollection } from '../../assets/GraphicAssetCollection';
import { createFakeTexture, type FakeTexture } from './FakeTexture';

// node has no canvas 2d, so the gif decode is faked; each test wires the frame set
const gifSourceFrom = vi.hoisted(() => vi.fn());

vi.mock('pixi.js/gif', () => ({ GifSource: { from: gifSourceFrom } }));

type FakeSource = {
    autoGarbageCollect: boolean;
    destroyed: boolean;
    pixelWidth: number;
    pixelHeight: number;
    resource: { close: ReturnType<typeof vi.fn> };
    off: (event: string) => void;
    style: null;
    destroy: () => void;
};

const makeFakeSource = (): FakeSource => {
    const source: FakeSource = {
        autoGarbageCollect: true,
        destroyed: false,
        pixelWidth: 64,
        pixelHeight: 64,
        resource: { close: vi.fn() },
        off: () => undefined,
        style: null,
        destroy: () => {
            source.destroyed = true;
        },
    };

    return source;
};

const makeData = (type: string): IAssetData => ({
    type,
    assets: [{ name: `${type}_a`, source: `${type}_a`, x: 0, y: 0 }],
});

const makeCollection = (type: string) => {
    const source = makeFakeSource();
    const frame = createFakeTexture(8, 8);
    const collection = new GraphicAssetCollection(
        makeData(type),
        source as unknown as TextureSource,
        { [`${type}_a`]: frame as unknown as Texture },
    );

    return { collection, source, frame };
};

// createCollection needs a Spritesheet-shaped { textureSource, textures } carrier
const makeSheet = (source: FakeSource, textures: Record<string, FakeTexture>) => ({
    textureSource: source as unknown as TextureSource,
    textures: textures as unknown as Record<string, Texture>,
});

describe('directional effect frames', () => {
    it.each([71, 72])('loads all eight directions of board %i from its own atlas', id => {
        const name = (board: number, direction: number) => `h_std_fx${board}_1_1_${direction}_0`;
        const assets = Array.from({ length: 8 }, (_, direction) => ({
            name: name(id, direction),
            source: direction % 2 === (id === 71 ? 0 : 1)
                ? name(id === 71 ? 72 : 71, direction)
                : undefined,
            x: -8,
            y: 28,
        }));
        const textures = Object.fromEntries(assets.map(asset => [
            asset.name, createFakeTexture(50, 26) as unknown as Texture,
        ]));
        const collection = new GraphicAssetCollection(
            { type: 'effect', assets }, undefined, textures,
        );
        try {
            for (const { name } of assets) {
                const frame = collection.getAsset(name)!;
                expect(frame.texture).toBe(textures[name]);
                expect([frame.x, frame.y]).toEqual([8, -28]);
            }
            collection.define({ type: 'effect', assets: [
                { name: assets[1].name, source: assets[0].name, flipH: true },
                { name: 'absent', source: 'also_absent' },
            ] });
            const alias = collection.getAsset(assets[1].name)!;
            expect(alias.texture).toBe(textures[assets[0].name]);
            expect(alias.flipH).toBe(true);
            expect(collection.getAsset('absent')).toBeUndefined();
        } finally {
            collection.unload();
        }
    });
});

describe('GraphicAssetCollection.unload', () => {
    it('destroys frames and the source, and eagerly closes the decoded bitmap', () => {
        const { collection, source, frame } = makeCollection('lib_a');

        expect(source.autoGarbageCollect).toBe(false);

        collection.unload();

        expect(collection.unloaded).toBe(true);
        expect(frame.destroyed).toBe(true);
        expect(source.destroyed).toBe(true);
        expect(source.resource.close).toHaveBeenCalledTimes(1);
        expect(collection.getAsset('lib_a_a')).toBeUndefined();
        expect(collection.getTexture('lib_a_a')).toBeUndefined();
    });

    it('is idempotent', () => {
        const { collection, source } = makeCollection('lib_b');

        collection.unload();
        collection.unload();

        expect(source.resource.close).toHaveBeenCalledTimes(1);
    });
});

describe('AssetManager collection eviction', () => {
    const setup = () => {
        const manager = new AssetManager();

        manager.setCollectionBudgetBytes(0);

        return manager;
    };

    const load = (manager: AssetManager, type: string) => {
        const source = makeFakeSource();
        const frame = createFakeTexture(8, 8);

        manager.createCollection(
            makeData(type),
            makeSheet(source, { [`${type}_a`]: frame }) as never,
        );

        return { source, frame };
    };

    const WELL_PAST_COLD = 10 * 60_000;

    it('evicts a cold, unreferenced collection over budget and purges every index', () => {
        const manager = setup();
        const { source, frame } = load(manager, 'lib_c');

        // the flat asset index and texture map are fed before eviction
        expect(manager.getAsset('lib_c_a')).toBeDefined();
        expect(manager.getTexture('lib_c_a')).toBeDefined();

        const evicted = manager.evictColdCollections(Date.now() + WELL_PAST_COLD);

        expect(evicted).toBe(1);
        expect(manager.getCollection('lib_c')).toBeUndefined();
        expect(manager.getAsset('lib_c_a')).toBeUndefined();
        expect(manager.getTexture('lib_c_a')).toBeUndefined();
        expect(source.destroyed).toBe(true);
        expect(frame.destroyed).toBe(true);
        expect(source.resource.close).toHaveBeenCalled();
    });

    it('never evicts a referenced collection', () => {
        const manager = setup();

        load(manager, 'lib_d');

        const collection = manager.getCollection('lib_d');

        collection?.addReference();

        expect(manager.evictColdCollections(Date.now() + WELL_PAST_COLD)).toBe(0);
        expect(manager.getCollection('lib_d')).toBeDefined();

        collection?.removeReference();

        expect(manager.evictColdCollections(Date.now() + WELL_PAST_COLD)).toBe(1);
    });

    it('never evicts pinned collections (room planes, cursor, arrow, placeholders)', () => {
        const manager = setup();
        const pinned = [
            'avatar_additions',
            'room',
            'tile_cursor',
            'selection_arrow',
            'place_holder',
            'wall_place_holder',
            'pet_place_holder',
        ];

        for (const name of pinned) load(manager, name);

        expect(manager.evictColdCollections(Date.now() + WELL_PAST_COLD)).toBe(0);

        for (const name of pinned) expect(manager.getCollection(name)).toBeDefined();
    });

    it('pins by exact name, not by prefix', () => {
        const manager = setup();

        // a furni library that merely shares the 'room' prefix must stay evictable
        load(manager, 'roomdivider');

        expect(manager.evictColdCollections(Date.now() + WELL_PAST_COLD)).toBe(1);
        expect(manager.getCollection('roomdivider')).toBeUndefined();
    });

    it('never evicts a collection touched inside the cold window', () => {
        const manager = setup();

        load(manager, 'lib_e');

        // a fresh touch resets the clock even when over budget
        manager.getCollection('lib_e');

        expect(manager.evictColdCollections(Date.now() + 1000)).toBe(0);
    });

    it('a re-download after eviction registers a fresh collection cleanly', () => {
        const manager = setup();

        load(manager, 'lib_f');
        manager.evictColdCollections(Date.now() + WELL_PAST_COLD);

        expect(manager.getCollection('lib_f')).toBeUndefined();

        const second = load(manager, 'lib_f');

        expect(manager.getCollection('lib_f')).toBeDefined();
        expect(manager.getAsset('lib_f_a')).toBeDefined();
        expect(second.frame.destroyed).toBe(false);
    });

    it('respects the budget: within budget nothing is evicted', () => {
        const manager = setup();

        manager.setCollectionBudgetBytes(1024 * 1024 * 1024);
        load(manager, 'lib_g');

        expect(manager.evictColdCollections(Date.now() + WELL_PAST_COLD)).toBe(0);
    });
});

describe('AssetManager url texture LRU', () => {
    type WithUrlStore = { setUrlTexture(url: string, texture: Texture): void };

    it('caps by dropping the oldest reference, never destroying', () => {
        const manager = new AssetManager();
        const store = manager as unknown as WithUrlStore;
        const first = createFakeTexture(4, 4);

        store.setUrlTexture('http://x/0.png', first as unknown as Texture);

        for (let i = 1; i <= 48; i++) {
            store.setUrlTexture(
                `http://x/${i}.png`,
                createFakeTexture(4, 4) as unknown as Texture,
            );
        }

        // 49 inserted, cap 48: the oldest reference is gone but was not destroyed
        expect(manager.getTexture('http://x/0.png')).toBeUndefined();
        expect(first.destroyed).toBe(false);
        expect(manager.getTexture('http://x/48.png')).toBeDefined();
    });

    it('a get refreshes recency', () => {
        const manager = new AssetManager();
        const store = manager as unknown as WithUrlStore;

        store.setUrlTexture(
            'http://x/keep.png',
            createFakeTexture(4, 4) as unknown as Texture,
        );

        for (let i = 0; i < 47; i++) {
            store.setUrlTexture(
                `http://x/f${i}.png`,
                createFakeTexture(4, 4) as unknown as Texture,
            );
        }

        // touching moves it to the young end before the cap-crossing insert
        expect(manager.getTexture('http://x/keep.png')).toBeDefined();

        store.setUrlTexture(
            'http://x/last.png',
            createFakeTexture(4, 4) as unknown as Texture,
        );

        expect(manager.getTexture('http://x/keep.png')).toBeDefined();
        expect(manager.getTexture('http://x/f0.png')).toBeUndefined();
    });
});

describe('AssetManager gif download', () => {
    it('keeps only the first composited frame and destroys the rest', async () => {
        const frames = [
            createFakeTexture(8, 8),
            createFakeTexture(8, 8),
            createFakeTexture(8, 8),
        ];

        gifSourceFrom.mockReturnValue({ textures: frames });
        vi.stubGlobal(
            'fetch',
            vi.fn(() =>
                Promise.resolve({
                    ok: true,
                    arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
                }),
            ),
        );

        try {
            const manager = new AssetManager();

            expect(await manager.downloadAsset('http://x/anim.gif')).toBe(true);
            expect(manager.getTexture('http://x/anim.gif')).toBe(frames[0]);
            expect(frames[0].destroyed).toBe(false);
            expect(frames[1].destroyed).toBe(true);
            expect(frames[2].destroyed).toBe(true);
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('marks the kept gif frame GC-eligible for after the LRU dereferences it', async () => {
        const frames = [createFakeTexture(8, 8), createFakeTexture(8, 8)];

        gifSourceFrom.mockReturnValue({ textures: frames });
        vi.stubGlobal(
            'fetch',
            vi.fn(() =>
                Promise.resolve({
                    ok: true,
                    arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
                }),
            ),
        );

        try {
            const manager = new AssetManager();

            expect(await manager.downloadAsset('http://x/anim.gif')).toBe(true);

            // gif frames are CanvasSources (pixi default autoGarbageCollect=false);
            // without the opt-in, the GPU copy would survive the reference drop forever
            expect(frames[0].source.autoGarbageCollect).toBe(true);
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
