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
});
