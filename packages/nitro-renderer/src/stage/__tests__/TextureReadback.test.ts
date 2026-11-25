import type { Renderer } from 'pixi.js';
import { RenderTexture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import {
    alignedBytesPerRow,
    sharpenReducedPixels,
    TextureReadback,
    unpackReadbackRows,
    unpremultiplyInPlace,
} from '../../utils/TextureReadback';

/*
 * Pins the two subtle parts of the readback primitive: the 256-byte row alignment
 * WebGPU imposes on copyTextureToBuffer (rows must be unpacked, never memcpy'd), and
 * the premultiplied-to-straight alpha conversion both backends need before pixels
 * become an image. The WebGPU device is faked structurally — the copy parameters and
 * the buffer lifecycle (unmap + destroy, destroy on the throw path too) are the
 * contract under test, not Dawn.
 */

describe('alignedBytesPerRow', () => {
    it('rounds a row of RGBA bytes up to the 256-byte alignment', () => {
        expect(alignedBytesPerRow(1)).toBe(256);
        expect(alignedBytesPerRow(64)).toBe(256);
        expect(alignedBytesPerRow(65)).toBe(512);
        expect(alignedBytesPerRow(90)).toBe(512);
        expect(alignedBytesPerRow(128)).toBe(512);
        expect(alignedBytesPerRow(200)).toBe(1024);
    });
});

describe('unpackReadbackRows', () => {
    it('drops row padding and unpremultiplies', () => {
        const width = 2;
        const height = 2;
        const bytesPerRow = 256;
        const mapped = new Uint8Array(bytesPerRow * height);

        // premultiplied half-alpha red at (0,0); opaque white at (1,1)
        mapped.set([128, 0, 0, 128], 0);
        mapped.set([255, 255, 255, 255], bytesPerRow + 4);

        const pixels = unpackReadbackRows(mapped, width, height, bytesPerRow, false);

        expect(pixels.length).toBe(width * height * 4);
        expect([...pixels.slice(0, 4)]).toEqual([255, 0, 0, 128]);
        expect([...pixels.slice(12, 16)]).toEqual([255, 255, 255, 255]);
        // untouched texels stay fully transparent black
        expect([...pixels.slice(4, 8)]).toEqual([0, 0, 0, 0]);
    });

    it('swizzles bgra sources into rgba', () => {
        const bytesPerRow = 256;
        const mapped = new Uint8Array(bytesPerRow);

        mapped.set([32, 64, 128, 255], 0);

        const pixels = unpackReadbackRows(mapped, 1, 1, bytesPerRow, true);

        expect([...pixels.slice(0, 4)]).toEqual([128, 64, 32, 255]);
    });
});

describe('unpremultiplyInPlace', () => {
    it('straightens partially transparent pixels and leaves opaque ones alone', () => {
        const pixels = new Uint8ClampedArray([
            64, 32, 16, 128, 10, 20, 30, 255, 0, 0, 0, 0,
        ]);

        unpremultiplyInPlace(pixels);

        expect([...pixels.slice(0, 4)]).toEqual([128, 64, 32, 128]);
        expect([...pixels.slice(4, 8)]).toEqual([10, 20, 30, 255]);
        expect([...pixels.slice(8, 12)]).toEqual([0, 0, 0, 0]);
    });
});

describe('sharpenReducedPixels', () => {
    it('sharpens across an edge while preserving soft alpha', () => {
        const pixels = new Uint8ClampedArray([100, 100, 100, 96, 200, 200, 200, 192]);

        const result = sharpenReducedPixels({ pixels, width: 2, height: 1 });

        expect(Array.from(result.pixels)).toEqual([76, 76, 76, 96, 224, 224, 224, 192]);
        expect(Array.from(pixels)).toEqual([100, 100, 100, 96, 200, 200, 200, 192]);
    });
});

type CopyCall = {
    source: { texture: unknown; origin: { x: number; y: number } };
    destination: { buffer: unknown; bytesPerRow: number; rowsPerImage: number };
    size: { width: number; height: number; depthOrArrayLayers: number };
};

const makeGpuRenderer = (fill: (mapped: Uint8Array, bytesPerRow: number) => void) => {
    const calls: CopyCall[] = [];
    const lifecycle: string[] = [];

    let mapped: ArrayBuffer | null = null;

    const buffer = {
        mapAsync: vi.fn(() => Promise.resolve(undefined)),
        getMappedRange: () => mapped!,
        unmap: () => lifecycle.push('unmap'),
        destroy: () => lifecycle.push('destroy'),
    };
    const device = {
        createBuffer: (descriptor: { size: number; usage: number }) => {
            mapped = new ArrayBuffer(descriptor.size);

            return buffer;
        },
        createCommandEncoder: () => ({
            copyTextureToBuffer: (
                source: CopyCall['source'],
                destination: CopyCall['destination'],
                size: CopyCall['size'],
            ) => {
                calls.push({ source, destination, size });
                fill(new Uint8Array(mapped!), destination.bytesPerRow);
            },
            finish: () => 'commands',
        }),
        queue: { submit: vi.fn() },
    };
    const renderer = {
        gpu: { device },
        texture: { getGpuSource: () => 'gpu-texture' },
    } as unknown as Renderer;

    return { renderer, calls, lifecycle };
};

describe('TextureReadback.readTexturePixels', () => {
    it('WebGPU: copies the frame rect with aligned rows and returns tight straight-alpha pixels', async () => {
        const texture = RenderTexture.create({ width: 3, height: 2 });
        const { renderer, calls, lifecycle } = makeGpuRenderer((bytes, bytesPerRow) => {
            // premultiplied half-alpha green at (0,0) of row 1
            bytes.set([0, 64, 0, 128], bytesPerRow);
        });

        const result = await TextureReadback.readTexturePixels(renderer, texture);

        expect(calls).toHaveLength(1);
        expect(calls[0].source.origin).toEqual({ x: 0, y: 0 });
        expect(calls[0].size).toEqual({ width: 3, height: 2, depthOrArrayLayers: 1 });
        expect(calls[0].destination.bytesPerRow).toBe(256);
        expect(result.width).toBe(3);
        expect(result.height).toBe(2);
        expect([...result.pixels.slice(12, 16)]).toEqual([0, 128, 0, 128]);
        // buffer never outlives the call, mapped range never read after unmap
        expect(lifecycle).toEqual(['unmap', 'destroy']);

        texture.destroy(true);
    });

    it('WebGL: delegates to pixi readPixels and straightens the alpha', async () => {
        const texture = RenderTexture.create({ width: 2, height: 1 });
        const renderer = {
            texture: {
                getPixels: () => ({
                    pixels: new Uint8ClampedArray([64, 32, 16, 128, 0, 0, 0, 0]),
                    width: 2,
                    height: 1,
                }),
            },
        } as unknown as Renderer;

        const result = await TextureReadback.readTexturePixels(renderer, texture);

        expect([...result.pixels]).toEqual([128, 64, 32, 128, 0, 0, 0, 0]);

        texture.destroy(true);
    });

    it('throws on a destroyed source instead of reading freed memory', async () => {
        const texture = RenderTexture.create({ width: 2, height: 2 });

        texture.destroy(true);

        const { renderer } = makeGpuRenderer(() => undefined);

        await expect(
            TextureReadback.readTexturePixels(renderer, texture),
        ).rejects.toThrow();
    });
});
