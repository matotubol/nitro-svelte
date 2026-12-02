/// <reference types="node" />

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { createFlashTextRenderer, type FlashLabelFormat } from '../flashTextRenderer';

const readFace = (face: string): unknown => {
    const url = new URL(
        `../../../../public/assets/flash/text/${face}.air51.json.gz`,
        import.meta.url,
    );
    return JSON.parse(gunzipSync(readFileSync(url)).toString('utf8'));
};

const ubuntu: FlashLabelFormat = {
    fontSize: 12,
    antiAliasType: 'advanced',
    sharpness: 80,
    thickness: -15,
    color: 0xffffff,
};

describe('Flash label rendering', () => {
    it('uses XML tracking for measuring wrapped text and paints its underline', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-bold'));
        const original = render('Group homeroom', ubuntu);
        const tracked = render('Group homeroom', { ...ubuntu, letterSpacing: -0.4 });
        const link = render('Group homeroom', { ...ubuntu, underline: true });
        if (!original || !tracked || !link)
            throw new Error('Expected group text bitmaps');
        expect(tracked.textWidth).toBeLessThan(original.textWidth);
        expect(link.textWidth).toBe(original.textWidth);
        expect(link.pixels).not.toEqual(original.pixels);
    });
    // Hashes come from Nitro React's FlashTextRenderer with the matching Habbo formats.
    it.each([
        [
            'ubuntu-bold',
            'Navigator',
            ubuntu,
            '8e6986dd9ff32c8cef7e1d84d80477e31807c9dc37adb46dc626b16fd44cbf73',
        ],
        [
            'ubuntu-bold',
            'Гостиница',
            ubuntu,
            '606c6bbb589acec315be35f5d1bbe843ccde28079d9c0e271a15b1bac255bd7e',
        ],
        [
            'volter',
            'Inventory',
            { fontSize: 9, antiAliasType: 'normal' } satisfies FlashLabelFormat,
            '6e2233d892dd604d61048a01b4c62251e1dc55cda10b669b995bc3d4e3d1572b',
        ],
    ] as const)('matches Nitro React for %s and %s', (face, text, format, hash) => {
        const render = createFlashTextRenderer(readFace(face));
        const bitmap = render(text, format);
        expect(bitmap).not.toBeNull();
        if (!bitmap) throw new Error('Expected a Flash bitmap');

        expect(createHash('sha256').update(bitmap.pixels).digest('hex')).toBe(hash);
    });

    it('leaves unsupported text to the DOM label', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-bold'));
        expect(render('Room 😀', ubuntu)).toBeNull();
        expect(render('Line one\nLine two', ubuntu)).toBeNull();
    });

    it.each(['0', '12', '200'])(
        'preserves the visible stroke weight of the white population count %s',
        count => {
            const render = createFlashTextRenderer(readFace('ubuntu-bold'));
            const badge = { ...ubuntu, preserveStrokeWeight: true };
            const logical = render(count, ubuntu);
            if (!logical) throw new Error('Expected a population count');
            expect(render(count, badge)).toEqual(logical);

            function inkArea(pixels: Uint8ClampedArray, scale: number) {
                let alpha = 0;
                for (let i = 3; i < pixels.length; i += 4) alpha += pixels[i];
                return alpha / (255 * scale * scale);
            }

            const referenceArea = inkArea(logical.pixels, 1);
            for (const scale of [1.5, 2]) {
                const original = render(count, ubuntu, undefined, scale);
                const scaled = render(count, badge, undefined, scale);
                if (!scaled || !original) throw new Error('Expected scaled counts');
                expect(
                    Math.abs(inkArea(scaled.pixels, scale) / referenceArea - 1),
                ).toBeLessThan(0.05);
                // The same glyph on a different surface keeps its own cached mask.
                expect(scaled.pixels).not.toEqual(original.pixels);
                expect(render(count, ubuntu, undefined, scale)).toEqual(original);
            }
        },
    );

    it('wraps and clamps labels within their layout width', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-bold'));
        const phrase = 'A long room name for the Navigator';
        const wrap = { width: 62, lineHeight: 15, center: false };
        const full = render(phrase, ubuntu, wrap);
        const clamped = render(phrase, ubuntu, { ...wrap, maxLines: 2 });
        const ellipsis = render('A long\nroom…', ubuntu, wrap);

        expect(full?.lines).toBeGreaterThan(2);
        expect(clamped?.width).toBeLessThanOrEqual(wrap.width);
        expect(clamped?.lines).toBe(2);
        expect(clamped?.pixels).toEqual(ellipsis?.pixels);
        expect(render(phrase, ubuntu, { ...wrap, width: 2 })).toBeNull();
    });

    it('draws the ellipsis in the Flash face when a single-line label is narrow', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-bold'));
        const sample = render('Navi…', ubuntu);
        if (!sample) throw new Error('Expected a Flash bitmap');

        expect(render('Navigator', ubuntu, { width: sample.width })).toEqual(sample);
        expect(render('Navigator', ubuntu, { width: 2 })).toBeNull();
    });

    it('reserves the speaker name only on the first chat line', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-bold'));
        const sentence = 'Welcome to the room';
        const width = 78;
        const lineHeight = 15;
        const full = render(sentence, ubuntu, { width, lineHeight });
        const reserved = render(sentence, ubuntu, {
            width,
            lineHeight,
            firstLineInset: 63,
        });
        const expected = render(`\n${sentence}`, ubuntu, { width, lineHeight });

        expect(full?.lines).toBe(2);
        expect(reserved?.lines).toBe(3);
        expect(reserved?.width).toBe(expected?.width);
        expect(reserved?.pixels).toEqual(expected?.pixels);
    });

    it.each([
        [
            'ubuntu-regular',
            'Socket Room 125',
            { ...ubuntu, color: 0 },
            103,
            18,
            98.7,
            '6d308df6fc4c9a11c642fa3158d6fd10985744049a55785845e46a233ff43c63',
        ],
        [
            'ubuntu-bold',
            '0',
            ubuntu,
            11,
            18,
            6.65,
            '027d8f7b0fa7b18a3b27cfadc3492a9ad2eae4fd50c036a8e9b3ec0fb8047895',
        ],
        [
            'volter',
            'Inventory',
            { fontSize: 9, antiAliasType: 'normal' },
            54,
            14,
            49.95,
            '6e2233d892dd604d61048a01b4c62251e1dc55cda10b669b995bc3d4e3d1572b',
        ],
    ] as const)(
        'preserves the logical %s field for "%s" across densities',
        (face, text, format, width, height, textWidth, hash) => {
            const render = createFlashTextRenderer(readFace(face));
            for (const scale of [0.8, 1.25, 1.5, 1.75, 2, 1]) {
                const bitmap = render(text, format, undefined, scale);
                if (!bitmap) throw new Error('Expected a Flash bitmap');
                const pixelWidth = Math.ceil(width * scale);
                const pixelHeight = Math.ceil(height * scale);
                expect(bitmap).toMatchObject({
                    width,
                    height,
                    textWidth,
                    lines: 1,
                    pixelWidth,
                    pixelHeight,
                });
                expect(bitmap.pixels.length).toBe(pixelWidth * pixelHeight * 4);
                expect(
                    bitmap.pixels.some((alpha, i) => i % 4 === 3 && alpha !== 0),
                ).toBe(true);
                if (scale === 1)
                    expect(
                        createHash('sha256').update(bitmap.pixels).digest('hex'),
                    ).toBe(hash);
                if (scale === 2 && face === 'ubuntu-regular') {
                    // A doubled 1x bitmap would paint adjacent samples of every
                    // two-column block identically.
                    expect(
                        bitmap.pixels.some(
                            (alpha, i, pixels) =>
                                i % 8 === 3 && alpha !== pixels[i + 4],
                        ),
                    ).toBe(true);
                }
            }
        },
    );

    it.each([1.25, 1.5, 1.75, 2])(
        'aligns centered lines and their first inset at %sx',
        scale => {
            const render = createFlashTextRenderer(readFace('ubuntu-bold'));
            const first = render('A', ubuntu, undefined, scale);
            const second = render('Room 125', ubuntu, undefined, scale);
            const block = render(
                'A\nRoom 125',
                ubuntu,
                {
                    width: 100,
                    lineHeight: 25,
                    firstLineInset: 9,
                    center: true,
                },
                scale,
            );
            if (!first || !second || !block) throw new Error('Expected centered lines');
            expect(block).toMatchObject({
                width: 58,
                height: 43,
                lines: 2,
                textWidth: 54,
            });
            const expected = new Uint8ClampedArray(block.pixels.length);
            // The 13px A fits in the 49px remaining after the inset, centered at x=27.
            for (const [line, x, y] of [
                [first, 27, 0],
                [second, 0, 25],
            ] as const) {
                const left = Math.round(x * scale);
                const top = Math.min(
                    Math.round(y * scale),
                    block.pixelHeight - line.pixelHeight,
                );
                for (let row = 0; row < line.pixelHeight; row++) {
                    expected.set(
                        line.pixels.subarray(
                            row * line.pixelWidth * 4,
                            (row + 1) * line.pixelWidth * 4,
                        ),
                        ((top + row) * block.pixelWidth + left) * 4,
                    );
                }
            }
            expect(block.pixels).toEqual(expected);
        },
    );

    it('keeps the same ellipsis through wrapping at fractional density', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-bold'));
        const bounds = { width: 62, lineHeight: 15, maxLines: 2 };
        const clamped = render(
            'A long room name for the Navigator',
            ubuntu,
            bounds,
            1.5,
        );
        expect(clamped?.lines).toBe(2);
        expect(clamped).toEqual(render('A long\nroom…', ubuntu, bounds, 1.5));
    });

    it('rejects invalid scales and oversized physical buffers before rasterization', () => {
        const render = createFlashTextRenderer(readFace('ubuntu-regular'));
        for (const scale of [0, -1, NaN, Infinity, 10000]) {
            expect(render('Socket Room 125', ubuntu, undefined, scale)).toBeNull();
        }
        expect(render('A\nB', ubuntu, { width: 80, lineHeight: 12000 }, 2)).toBeNull();
    });
});
