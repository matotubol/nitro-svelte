import type { TextureSource } from 'pixi.js';
import { BufferImageSource, RenderLayer, Texture } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { RoomObjectSprite } from '../../room/object/visualization/RoomObjectSprite';
import { AlphaHitmapCache, warmHitmask } from '../gpu/AlphaHitmapCache';
import { ObjectNode } from '../scene/ObjectNode';

const flushIdle = () => new Promise(resolve => setTimeout(resolve, 30));

// CPU-backed fake: physical 4x2 at resolution 2 (logical 2x1) — exercises the stride fix
const makeSource = (alphas: number[], pixelWidth: number, pixelHeight: number, resolution: number): TextureSource => {
    const data = new Uint8Array(pixelWidth * pixelHeight * 4);

    for (let i = 0; i < alphas.length; i++) data[(i * 4) + 3] = alphas[i];

    return {
        pixelWidth,
        pixelHeight,
        width: pixelWidth / resolution,
        height: pixelHeight / resolution,
        resolution,
        destroyed: false,
        data,
    } as unknown as TextureSource;
};

const makeTexture = (source: TextureSource, frameX = 0, frameY = 0): Texture => {
    return { source, frame: { x: frameX, y: frameY }, trim: null } as unknown as Texture;
};

describe('AlphaHitmapCache', () => {
    it('returns null (pending) before the mask is built, then decides', async () => {
        const cache = new AlphaHitmapCache(() => null);
        const source = makeSource([0, 255, 0, 255, 0, 0, 255, 255], 4, 2, 1);
        const texture = makeTexture(source);

        expect(cache.test(texture, 1, 0, 128)).toBeNull();

        await flushIdle();

        expect(cache.test(texture, 1, 0, 128)).toBe(true);
        expect(cache.test(texture, 0, 0, 128)).toBe(false);
    });

    it('indexes with the physical stride (legacy stride bug fixed)', async () => {
        // physical row 0: [0,0,0,255], row 1: [255,0,0,0]; logical size 2x1 @ res 2
        const cache = new AlphaHitmapCache(() => null);
        const source = makeSource([0, 0, 0, 255, 255, 0, 0, 0], 4, 2, 2);
        const texture = makeTexture(source);

        cache.test(texture, 0, 0, 128);
        await flushIdle();

        // logical (1.4, 0.1) -> physical dx=(1.4*2+.5)|0=3, dy=(0.1*2+.5)|0=0 -> index 3
        expect(cache.test(texture, 1.4, 0.1, 128)).toBe(true);
        // logical (0, 0.4) -> physical dx=0, dy=1 -> index 4 (255): only correct with stride 4
        expect(cache.test(texture, 0, 0.4, 128)).toBe(true);
        // logical (0.6, 0.1) -> physical dx=1, dy=0 -> index 1 (0)
        expect(cache.test(texture, 0.6, 0.1, 128)).toBe(false);
    });

    it('applies frame offsets like the legacy hit test', async () => {
        const cache = new AlphaHitmapCache(() => null);
        const source = makeSource([0, 255, 0, 0], 4, 1, 1);
        const framed = makeTexture(source, 1, 0);

        cache.test(framed, 0, 0, 128);
        await flushIdle();

        // local 0 + frame.x 1 -> physical 1 (opaque)
        expect(cache.test(framed, 0, 0, 128)).toBe(true);
        expect(cache.test(framed, 1, 0, 128)).toBe(false);
    });

    it('respects the tolerance threshold exactly', async () => {
        const cache = new AlphaHitmapCache(() => null);
        const source = makeSource([127, 128], 2, 1, 1);
        const texture = makeTexture(source);

        cache.test(texture, 0, 0, 128);
        await flushIdle();

        expect(cache.test(texture, 0, 0, 128)).toBe(false);
        expect(cache.test(texture, 1, 0, 128)).toBe(true);
    });

    it('re-pends when the content version changes (render-target re-blit)', async () => {
        const cache = new AlphaHitmapCache(() => null);
        const source = makeSource([255], 1, 1, 1);
        const texture = makeTexture(source);

        cache.test(texture, 0, 0, 128, 0);
        await flushIdle();

        expect(cache.test(texture, 0, 0, 128, 0)).toBe(true);
        expect(cache.test(texture, 0, 0, 128, 1)).toBeNull();
    });

    it('rejects out-of-bounds lookups', async () => {
        const cache = new AlphaHitmapCache(() => null);
        const source = makeSource([255], 1, 1, 1);
        const texture = makeTexture(source);

        cache.test(texture, 0, 0, 128);
        await flushIdle();

        expect(cache.test(texture, 5, 0, 128)).toBe(false);
        expect(cache.test(texture, -2, 0, 128)).toBe(false);
    });

    it('reads raw RGBA living in .resource (real BufferImageSource layout)', async () => {
        const data = new Uint8Array(8);

        data[3] = 255;

        const source = { pixelWidth: 2, pixelHeight: 1, resolution: 1, destroyed: false, resource: data } as unknown as TextureSource;
        const texture = makeTexture(source);
        const cache = new AlphaHitmapCache(() => null);

        cache.test(texture, 0, 0, 128);
        await flushIdle();

        expect(cache.test(texture, 0, 0, 128)).toBe(true);
        expect(cache.test(texture, 1, 0, 128)).toBe(false);
    });
});

describe('warmHitmask', () => {
    it('builds CPU masks before any test() asks; the store is shared across instances', async () => {
        const source = makeSource([255, 0], 2, 1, 1);
        const texture = makeTexture(source);

        warmHitmask(texture);
        await flushIdle();

        // a brand-new cache decides on its FIRST consult: no pending window left
        expect(new AlphaHitmapCache(() => null).test(texture, 0, 0, 128)).toBe(true);
        expect(new AlphaHitmapCache(() => null).test(texture, 1, 0, 128)).toBe(false);
    });

    it('skips render-target-like sources (no CPU bytes, no GPU work)', async () => {
        const source = { pixelWidth: 2, pixelHeight: 1, resolution: 1, destroyed: false } as unknown as TextureSource;

        warmHitmask(makeTexture(source));
        await flushIdle();

        // still pending on first consult: warming never queued a GPU extract
        expect(new AlphaHitmapCache(() => null).test(makeTexture(source), 0, 0, 128)).toBeNull();
    });

    it('ObjectNode.sync warms masks at add time', async () => {
        const bytes = new Uint8Array(8);

        bytes[3] = 255;

        const texture = new Texture({ source: new BufferImageSource({ resource: bytes, width: 2, height: 1 }) });
        const record = new RoomObjectSprite();

        record.texture = texture;

        const node = new ObjectNode(new RenderLayer());

        node.sync([record], 1, 1, false, 0);
        await flushIdle();

        // first hover after add: the mask is already decided
        expect(new AlphaHitmapCache(() => null).test(texture, 0, 0, 128)).toBe(true);
        expect(new AlphaHitmapCache(() => null).test(texture, 1, 0, 128)).toBe(false);
    });
});
