import { NitroLogger } from '@nitrodevco/nitro-api';
import { Spritesheet, Texture, TextureSource } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AssetManager } from '../../assets/AssetManager';
import { GraphicAssetCollection } from '../../assets/GraphicAssetCollection';
import { FurnitureAnimatedVisualizationData } from '../../room/object/visualization/furniture/FurnitureAnimatedVisualizationData';
import { FurnitureVisualizationData } from '../../room/object/visualization/furniture/FurnitureVisualizationData';
import { TextureUtils } from '../../utils/TextureUtils';
import blush from './fixtures/atlas/acc_face_U_blush.json';
import clownmask from './fixtures/atlas/clothing_clownmask.json';
import dance from './fixtures/atlas/Dance1.json';

// These are converter output from three downloaded libraries, without image bytes.
// Real Pixi sheets and frame textures are exercised; only HTTP and native image
// decoding are replaced so this runs in Node without a browser or GPU.
vi.mock('pixi.js/gif', () => ({ GifSource: { from: vi.fn() } }));

const ROOT = 'https://assets.example/converted/furniture/clothing_clownmask/';
const URL = `${ROOT}manifest.json`;

describe('AssetManager manifest loading', () => {
    let manager: AssetManager;
    let fetched: ReturnType<typeof vi.fn<(url: string) => Promise<Response>>>;
    let decoded: {
        texture: Texture;
        source: TextureSource;
        close: ReturnType<typeof vi.fn>;
    }[];

    function serve(manifest: unknown, badImage?: string): void {
        fetched.mockImplementation((url: string) => {
            if (url.split(/[?#]/)[0].endsWith('.json'))
                return Promise.resolve(
                    new Response(JSON.stringify(manifest), {
                        headers: { 'Content-Type': 'application/json' },
                    }),
                );

            return Promise.resolve(
                new Response(new Uint8Array([1]), {
                    status: url === badImage ? 404 : 200,
                    headers: { 'Content-Type': 'image/png' },
                }),
            );
        });
    }

    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('window', { NitroParsedConfig: {} });
        manager = new AssetManager();
        fetched = vi.fn();
        decoded = [];
        vi.stubGlobal('fetch', fetched);
        vi.spyOn(NitroLogger, 'error').mockImplementation(() => undefined);
        vi.spyOn(TextureUtils, 'createImageTexture').mockImplementation(() => {
            const close = vi.fn();
            const source = new TextureSource({
                width: 32,
                height: 77,
                resource: { close },
            });
            const texture = new Texture({ source });
            decoded.push({ texture, source, close });
            return Promise.resolve(texture);
        });
    });

    afterEach(() => {
        for (const collection of manager.collections.values())
            (collection as GraphicAssetCollection).unload();
        vi.clearAllTimers();
        vi.useRealTimers();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('starts atlas images before a room manifest burst finishes downloading', async () => {
        const pending: (() => void)[] = [];
        fetched.mockImplementation((url: string) => {
            if (!url.endsWith('.json'))
                return Promise.resolve(new Response(new Uint8Array([1])));
            return new Promise<Response>(resolve =>
                pending.push(() => resolve(new Response(JSON.stringify(clownmask)))),);
        });
        const loading = manager.downloadAssets(
            Array.from({ length: 20 }, (_, index) => `${ROOT}${index}.json`),
        );
        expect(fetched).toHaveBeenCalledTimes(4);
        pending.shift()!();
        for (let tick = 0; tick < 30; tick++) await Promise.resolve();
        expect(fetched.mock.calls.some(([url]) => url.endsWith('.png'))).toBe(true);
        expect(
            fetched.mock.calls.filter(([url]) => url.endsWith('.json')).length,
        ).toBeLessThan(20);
        for (let batch = 0; batch < 20; batch++) {
            for (const release of pending.splice(0)) release();
            for (let tick = 0; tick < 30; tick++) await Promise.resolve();
        }
        expect(await loading).toBe(true);
    });

    it('loads converted furniture with exact normalized frames, offsets and mirrored aliases', async () => {
        serve(clownmask);
        expect(await manager.downloadAsset(URL)).toBe(true);

        const collection = manager.getCollection('clothing_clownmask');
        const normal = manager.getAsset('clothing_clownmask_64_a_0_0');
        const mirror = manager.getAsset('clothing_clownmask_64_a_2_0');
        expect(collection?.data.logicType).toBe('furniture_purchasable_clothing');
        expect(normal?.texture?.frame).toMatchObject({
            x: 0,
            y: 0,
            width: 32,
            height: 48,
        });
        expect(normal).toMatchObject({ x: -15, y: -41, flipH: false });
        expect(mirror).toMatchObject({ x: -15, y: -41, flipH: true });
        expect(mirror?.texture).toBe(normal?.texture);
        expect(manager.getTexture('clothing_clownmask_icon_a')?.source).toBe(
            normal?.texture?.source,
        );
        expect(fetched.mock.calls.map(([url]) => url)).toEqual([
            URL,
            `${ROOT}images/0001.png`,
        ]);
    });

    it('loads figure aliases while preserving the original library identity and content type', async () => {
        const manifest = structuredClone(blush);
        Object.assign(manifest.documents[0].data, { type: 'fa' });
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(manager.getCollection(blush.library)?.data.type).toBe('fa');
        expect(manager.getCollection('fa')).toBeUndefined();
        expect(manager.getAsset('h_lsp_fa_2473_2_0')).toMatchObject({ x: 59, y: 130 });
        expect(manager.getAsset('h_lsp_fa_2473_2_0')?.texture).toBe(
            manager.getAsset('h_lay_fa_2473_2_0')?.texture,
        );
    });

    it('hands furniture visualizations their sprite-name prefix without mutating content type', async () => {
        const manifest = structuredClone(clownmask);
        Object.assign(manifest.documents[0].data, { type: 'furniture' });
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(true);
        const data = manager.getCollection(clownmask.library)!.data;
        const visualization = new FurnitureAnimatedVisualizationData();
        try {
            expect(visualization.initialize(data)).toBe(true);
            expect(visualization.type).toBe('clothing_clownmask');
            expect(data.type).toBe('furniture');
            expect(visualization.hasAnimation(64, 1)).toBe(true);
        } finally {
            visualization.dispose();
        }
    });

    it('retains type-only sprite identities for generic placeholders', async () => {
        const manifest = structuredClone(clownmask);
        const data: Record<string, unknown> = manifest.documents[0].data;
        delete data.name;
        data.type = 'place_holder';
        serve({ ...manifest, collection: 'place_holder' });
        expect(await manager.downloadAsset(URL)).toBe(true);
        const visualization = new FurnitureVisualizationData();
        try {
            expect(
                visualization.initialize(manager.getCollection('place_holder')!.data),
            ).toBe(true);
            expect(visualization.type).toBe('place_holder');
        } finally {
            visualization.dispose();
        }
    });

    it('registers animation-only effects without inventing or decoding an atlas', async () => {
        serve(dance);
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(manager.getCollection('Dance1')?.data.animations).toEqual(
            dance.documents[0].data.animations,
        );
        expect(fetched).toHaveBeenCalledTimes(1);
        expect(decoded).toHaveLength(0);
    });

    it('uses an explicit collection key for boot assets while preserving source metadata', async () => {
        serve({ ...dance, collection: 'avatar_additions' });
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(manager.getCollection('avatar_additions')?.data.animations).toEqual(
            dance.documents[0].data.animations,
        );
        expect(manager.getCollection('Dance1')).toBeUndefined();
    });

    it('resolves a relative manifest using the hosting document base URI', async () => {
        vi.stubGlobal('document', { baseURI: 'https://assets.example/client/' });
        serve(clownmask);
        expect(await manager.downloadAsset('../converted/manifest.json')).toBe(true);
        expect(fetched.mock.calls[1][0]).toBe(
            'https://assets.example/converted/images/0001.png',
        );
    });

    it('resolves image paths relative to the manifest and does not propagate its query or fragment', async () => {
        serve(clownmask);
        expect(await manager.downloadAsset(`${URL}?revision=8#library`)).toBe(true);
        expect(fetched.mock.calls.map(([url]) => url)).toEqual([
            `${URL}?revision=8#library`,
            `${ROOT}images/0001.png`,
        ]);
    });

    it('shares concurrent requests and never decodes an already registered library again', async () => {
        serve(clownmask);
        expect(
            await Promise.all([manager.downloadAsset(URL), manager.downloadAsset(URL)]),
        ).toEqual([true, true]);
        expect(fetched).toHaveBeenCalledTimes(2);
        expect(decoded).toHaveLength(1);
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(fetched).toHaveBeenCalledTimes(2);
        expect(await manager.downloadAsset(`${URL}?new-request`)).toBe(true);
        expect(decoded).toHaveLength(1);
    });

    it('deduplicates the same library requested concurrently through distinct URLs', async () => {
        serve(clownmask);
        expect(
            await Promise.all([
                manager.downloadAsset(URL),
                manager.downloadAsset(`${URL}?revision=2`),
            ]),
        ).toEqual([true, true]);
        expect(decoded).toHaveLength(1);
        expect(manager.collections.size).toBe(1);
    });

    it('loads distinct domain collections that share an upstream library name', async () => {
        const furniture = { ...structuredClone(clownmask), collection: 'shared' };
        const effect = {
            ...structuredClone(dance),
            library: clownmask.library,
            collection: 'effects/shared',
        };
        fetched.mockImplementation((url: string) => {
            const body = url.endsWith('.json')
                ? JSON.stringify(url.includes('/effect/') ? effect : furniture)
                : new Uint8Array([1]);
            return Promise.resolve(new Response(body));
        });
        expect(
            await Promise.all([
                manager.downloadAsset(URL),
                manager.downloadAsset(
                    'https://assets.example/effect/shared/manifest.json',
                ),
            ]),
        ).toEqual([true, true]);
        expect(manager.collections.size).toBe(2);
        expect(manager.getCollection('shared')?.data.logicType).toBe(
            'furniture_purchasable_clothing',
        );
        expect(manager.getCollection('effects/shared')?.data.animations).toEqual(
            dance.documents[0].data.animations,
        );
        expect(decoded).toHaveLength(1);
    });

    function twoSheets() {
        const manifest = structuredClone(clownmask);
        const second = structuredClone(manifest.documents[0]);
        second.spritesheet.meta.image = 'images/0002.png';
        second.spritesheet.frames = Object.fromEntries(
            Object.entries(second.spritesheet.frames).map(([name, frame]) => [
                `second_${name}`,
                frame,
            ]),
        ) as typeof second.spritesheet.frames;
        for (const asset of second.data.assets) {
            asset.name = `second_${asset.name}`;
            if (asset.source) asset.source = `second_${asset.source}`;
        }
        manifest.documents.push(second);
        manifest.images.push('images/0002.png');
        Object.assign(manifest.files, {
            'images/0002.png': manifest.files['images/0001.png'],
        });
        return manifest;
    }

    it('owns every sheet, counts every source once and evicts all frames and decoded pixels', async () => {
        serve(twoSheets());
        expect(await manager.downloadAsset(URL)).toBe(true);
        const collection = manager.getCollection(
            clownmask.library,
        ) as GraphicAssetCollection;
        const first = manager.getTexture('clothing_clownmask_icon_a')!;
        const second = manager.getTexture('second_clothing_clownmask_icon_a')!;
        expect(first.source).not.toBe(second.source);
        expect(collection.byteEstimate).toBe(32 * 77 * 8 * 2);
        expect(decoded.every(({ source }) => !source.autoGarbageCollect)).toBe(true);
        manager.setCollectionBudgetBytes(1);
        expect(manager.evictColdCollections(Date.now() + 10 * 60_000)).toBe(1);
        expect(manager.getCollection(clownmask.library)).toBeUndefined();
        expect(manager.getAsset('second_clothing_clownmask_icon_a')).toBeUndefined();
        expect(manager.getTexture('second_clothing_clownmask_icon_a')).toBeUndefined();
        expect(first.destroyed).toBe(true);
        expect(second.destroyed).toBe(true);
        for (const { source, close } of decoded) {
            expect(source.destroyed).toBe(true);
            expect(close).toHaveBeenCalledTimes(1);
        }
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(manager.getTexture('second_clothing_clownmask_icon_a')).toBeDefined();
        expect(decoded).toHaveLength(4);
    });

    it('starts independent images together and waits for late allocations before failure cleanup', async () => {
        serve(twoSheets());
        const decode = vi.spyOn(TextureUtils, 'createImageTexture');
        const original = decode.getMockImplementation()!;
        let finishDecode!: () => void;
        decode.mockImplementationOnce(() => Promise.reject(new Error('bad image')));
        decode.mockImplementationOnce(
            () =>
                new Promise<Texture>(resolve => {
                    finishDecode = () => {
                        void original(new ArrayBuffer(1)).then(resolve);
                    };
                }),
        );
        let settled = false;
        const loading = manager.downloadAsset(URL).then(result => {
            settled = true;
            return result;
        });
        for (let tick = 0; tick < 50; tick++) await Promise.resolve();
        expect(decode).toHaveBeenCalledTimes(2);
        expect(settled).toBe(false);
        finishDecode();
        expect(await loading).toBe(false);
        expect(manager.collections.size).toBe(0);
        expect(decoded).toHaveLength(1);
        expect(decoded[0].source.destroyed).toBe(true);
        expect(decoded[0].close).toHaveBeenCalledTimes(1);
    });

    it('publishes nothing when one image fails and allows a complete retry', async () => {
        serve(twoSheets(), `${ROOT}images/0002.png`);
        expect(await manager.downloadAsset(URL)).toBe(false);
        expect(manager.collections.size).toBe(0);
        expect(manager.getTexture('clothing_clownmask_icon_a')).toBeUndefined();
        for (const { source, close } of decoded) {
            expect(source.destroyed).toBe(true);
            expect(close).toHaveBeenCalledTimes(1);
        }
        serve(twoSheets());
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(manager.getTexture('second_clothing_clownmask_icon_a')).toBeDefined();
    });

    it('shares one decoded image between sheets and releases its bitmap once', async () => {
        const manifest = twoSheets();
        manifest.documents[1].spritesheet.meta.image = manifest.images[0];
        manifest.images.pop();
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(true);
        const collection = manager.getCollection(
            clownmask.library,
        ) as GraphicAssetCollection;
        expect(decoded).toHaveLength(1);
        expect(collection.byteEstimate).toBe(32 * 77 * 8);
        expect(manager.getTexture('second_clothing_clownmask_icon_a')?.source).toBe(
            manager.getTexture('clothing_clownmask_icon_a')?.source,
        );
        collection.unload();
        expect(decoded[0].close).toHaveBeenCalledTimes(1);
    });

    it('rejects out-of-bounds frames and closes the decoded image', async () => {
        const manifest = structuredClone(clownmask);
        manifest.documents[0].spritesheet.frames.clothing_clownmask_icon_a.frame.x = 32;
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(false);
        expect(manager.collections.size).toBe(0);
        expect(decoded[0].source.destroyed).toBe(true);
        expect(decoded[0].close).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            'fits physically despite a wider logical frame',
            { x: 0, y: 0, w: 40, h: 20 },
            true,
        ],
        [
            'exceeds physical height despite fitting logically',
            { x: 0, y: 55, w: 30, h: 20 },
            false,
        ],
    ])('checks rotated atlas bounds: %s', async (_label, rectangle, accepted) => {
        const manifest = structuredClone(clownmask);
        const frame =
            manifest.documents[0].spritesheet.frames.clothing_clownmask_icon_a;
        frame.rotated = true;
        frame.frame = rectangle;
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(accepted);
        if (accepted) {
            expect(
                manager.getTexture('clothing_clownmask_icon_a')?.frame,
            ).toMatchObject({ width: rectangle.h, height: rectangle.w });
        } else {
            expect(manager.collections.size).toBe(0);
            expect(decoded[0].source.destroyed).toBe(true);
            expect(decoded[0].close).toHaveBeenCalledTimes(1);
        }
    });

    it('preserves zero-area upstream placeholder frames', async () => {
        const manifest = structuredClone(clownmask);
        const frame =
            manifest.documents[0].spritesheet.frames.clothing_clownmask_icon_a;
        frame.frame = { x: 0, y: 0, w: 0, h: 0 };
        frame.sourceSize = { w: 0, h: 0 };
        frame.spriteSourceSize = { x: 0, y: 0, w: 0, h: 0 };
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(true);
        expect(manager.getTexture('clothing_clownmask_icon_a')?.frame).toMatchObject({
            width: 0,
            height: 0,
        });
    });

    it('releases all parsed frames and sources if a later spritesheet parse fails', async () => {
        serve(twoSheets());
        // The mock invokes the original with its actual sheet as the receiver.
        // eslint-disable-next-line @typescript-eslint/unbound-method
        const original = Spritesheet.prototype.parse;
        const parsed: Spritesheet[] = [];
        vi.spyOn(Spritesheet.prototype, 'parse').mockImplementation(async function (
            this: Spritesheet,
        ) {
            parsed.push(this);
            await original.call(this);
            if (parsed.length === 2) throw new Error('decode interrupted');
            return this.textures;
        });
        expect(await manager.downloadAsset(URL)).toBe(false);
        expect(manager.collections.size).toBe(0);
        expect(manager.getAsset('clothing_clownmask_icon_a')).toBeUndefined();
        for (const { source, close } of decoded) {
            expect(source.destroyed).toBe(true);
            expect(close).toHaveBeenCalledTimes(1);
        }
        for (const sheet of parsed)
            for (const texture of Object.values(sheet.textures ?? {}))
                expect(texture.destroyed).toBe(true);
    });

    it.each([
        ['unknown format', { format: 'zip-atlas' }],
        ['unsupported version', { version: 2 }],
        ['missing library', { library: '' }],
        ['undeclared sheet image', { images: [] }],
    ])('rejects %s before image decoding', async (_description, patch) => {
        serve({ ...structuredClone(clownmask), ...patch });
        expect(await manager.downloadAsset(URL)).toBe(false);
        expect(manager.collections.size).toBe(0);
        expect(decoded).toHaveLength(0);
    });

    it('rejects stale nested visualization maps before image decoding', async () => {
        const manifest = structuredClone(clownmask);
        Object.assign(manifest.documents[0].data.visualizations[1], {
            directions: { '0': {}, '2': {} },
        });
        serve(manifest);
        expect(await manager.downloadAsset(URL)).toBe(false);
        expect(manager.collections.size).toBe(0);
        expect(decoded).toHaveLength(0);
    });
});
