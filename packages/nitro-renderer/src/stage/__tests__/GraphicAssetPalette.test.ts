import { describe, expect, it } from 'vitest';

import { GraphicAssetPalette } from '../../assets/GraphicAssetPalette';

const pixel = (data: Uint8ClampedArray, i: number): number[] => [...data.slice(i * 4, i * 4 + 4)];

describe('GraphicAssetPalette', () => {
    it('remaps RGB from the green-channel index and preserves alpha', () => {
        const palette = new GraphicAssetPalette([[10, 20, 30], [40, 50, 60]], 0xffffff, 0xffffff);
        // [r, g(index), b, a] per pixel
        const data = new Uint8ClampedArray([200, 0, 200, 255, 200, 1, 200, 128]);

        palette.remapPixels(data);

        expect(pixel(data, 0)).toEqual([10, 20, 30, 255]);
        expect(pixel(data, 1)).toEqual([40, 50, 60, 128]);
    });

    it('pads short palettes so high indices resolve to black', () => {
        const palette = new GraphicAssetPalette([[1, 2, 3]], 0xffffff, 0xffffff);
        const data = new Uint8ClampedArray([0, 255, 0, 77]);

        palette.remapPixels(data);

        expect(pixel(data, 0)).toEqual([0, 0, 0, 77]);
    });

    it('falls back to the original texture when the source has no CPU resource', () => {
        const palette = new GraphicAssetPalette([], 0xffffff, 0xffffff);
        const texture = { source: {} } as never;

        expect(palette.applyPalette(texture)).toBe(texture);
    });
});
