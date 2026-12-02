import { ColorMatrixFilter } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { AvatarDataContainer } from '../../avatar/animation/AvatarDataContainer';

// Renderer unit tests run without a GPU. Capture the uniform passed to Pixi's filter.
vi.mock('pixi.js', () => ({
    ColorMatrixFilter: class {
        matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    },
}));
vi.mock('pixi-filters', () => ({ AdjustmentFilter: class {} }));

const ICE = { ink: 4, background: '#FFFFFF', foreground: '#00FFFF' };

function applyMatrix(matrix: readonly number[], rgba: number[]): number[] {
    const [r, g, b, a] = rgba;
    return [0, 5, 10, 15].map(row =>
        Math.round(
            matrix[row] * r +
                matrix[row + 1] * g +
                matrix[row + 2] * b +
                matrix[row + 3] * a +
                matrix[row + 4] * 255,
        ),
    );
}

describe('the Ice avatar palette (fx.12)', () => {
    it.each([
        { source: [0, 0, 0, 255], iceRed: 254 },
        { source: [255, 0, 0, 255], iceRed: 170 },
        { source: [0, 255, 0, 255], iceRed: 170 },
        { source: [0, 0, 255, 255], iceRed: 170 },
        { source: [255, 255, 255, 255], iceRed: 2 },
        { source: [128, 64, 32, 128], iceRed: 181 },
    ])(
        'maps $source through white to cyan and preserves opacity',
        ({ source, iceRed }) => {
            const filter = new AvatarDataContainer(ICE).colorTransform;
            if (!(filter instanceof ColorMatrixFilter))
                throw new Error('Expected an Ice palette filter');

            const [r, g, b, a] = applyMatrix(filter.matrix, source);
            // Flash quantizes grayscale before indexing its 256-entry palette.
            expect(Math.abs(r - iceRed)).toBeLessThanOrEqual(1);
            expect([g, b, a]).toEqual([255, 255, source[3]]);
        },
    );
});
