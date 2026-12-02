/// <reference types="node" />
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

import { Air32NativeTextRenderer } from '../Air32NativeTextRenderer';
import { prepareAir32NativeBundle } from '../nativeFont';
import type { RasterCache } from '../types';

function fontRenderer(face: 'ubuntu-regular' | 'volter') {
    const url = new URL(
        `../../../../../public/assets/flash/text/${face}.air51.json.gz`,
        import.meta.url,
    );
    const bundle: unknown = JSON.parse(gunzipSync(readFileSync(url)).toString());
    return new Air32NativeTextRenderer(prepareAir32NativeBundle(bundle));
}

describe('density-aware retained text', () => {
    it('paints a one-logical-pixel underline and etch at the physical baseline', () => {
        const renderer = fontRenderer('ubuntu-regular');
        for (const scale of [1, 1.25, 1.5, 2]) {
            // Spaces isolate the decoration from glyph ink.
            const line = renderer.renderRetained('    ', {
                size: 12,
                color: 0,
                textDecoration: 'underline',
                etchingColor: 0xffffffff,
                etchingPosition: 'bottom',
                rasterScale: scale,
            });
            const inkRows: number[] = [];
            for (let y = 0; y < line.height; y++) {
                const offset = (y * line.width + Math.ceil(3 * scale)) * 4;
                if (line.retainedPixels[offset + 3]) inkRows.push(y);
            }
            const top = (line.baseline + 1) * scale;
            const bottom = (line.baseline + 3) * scale;
            expect(inkRows[0]).toBe(Math.floor(top));
            expect(inkRows.at(-1)).toBe(Math.ceil(bottom) - 1);
        }
    });

    it('reuses only matching device masks and restores the original decorated 1x run', () => {
        const renderer = fontRenderer('ubuntu-regular');
        const rasterCache: RasterCache = { entries: new Map(), bytes: 0 };
        const options = {
            size: 12,
            color: 0x303030,
            sharpness: 80,
            thickness: -15,
            textDecoration: 'underline',
            etchingColor: 0xb2ffffff,
            etchingPosition: 'bottom-right',
        } as const;
        for (const rasterScale of [1.3333, 2, 1.25, 1.3333, 1]) {
            const style = { ...options, rasterScale };
            const reference = renderer.renderRetained('Socket Room 125', style);
            const cached = renderer.renderRetained('Socket Room 125', {
                ...style,
                rasterCache,
            });
            expect(cached.retainedPixels).toEqual(reference.retainedPixels);
            if (rasterScale === 1) {
                // Recorded from the retained AIR renderer before density support.
                expect(
                    createHash('sha256').update(cached.retainedPixels).digest('hex'),
                ).toBe(
                    '3b54777b6fd4de0c579d4ebee5a2cc41be108dd0d91d72e336abd58e880bf0c2',
                );
            }
        }
    });

    it('preserves the area of Volter stems between whole device pixels', () => {
        const renderer = fontRenderer('volter');
        for (const rasterScale of [1, 1.25, 1.5, 1.75, 2]) {
            const { retainedPixels } = renderer.renderRetained('llllllll', {
                size: 9,
                antiAliasType: 'normal',
                stageQuality: 'low',
                normalPenLayout: 'units',
                rasterScale,
            });
            let area = 0;
            let partial = false;
            for (let offset = 3; offset < retainedPixels.length; offset += 4) {
                const alpha = retainedPixels[offset];
                area += alpha / 255;
                if (alpha > 0 && alpha < 255) partial = true;
            }
            // Eight one-by-seven stems. Integer scales keep the pixel font's binary mask.
            expect(Math.abs(area / rasterScale ** 2 - 56)).toBeLessThan(0.25);
            expect(partial).toBe(!Number.isInteger(rasterScale));
        }
    });
});
