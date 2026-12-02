import { describe, expect, it } from 'vitest';

import { flashLabelFallbackFont, flashLabelStyles } from '../flashLabelStyles';

describe('Flash label fallback fonts', () => {
    it.each([
        ['quest_bold', 'normal bold 12px Ubuntu, sans-serif'],
        ['u_bold_italic', 'italic bold 12px Ubuntu, sans-serif'],
        ['ubuntu_condensed_title', 'normal normal 18px GameUbuntu, sans-serif'],
        ['regular', 'normal normal 9px Goldfish, monospace'],
        ['frame_title', 'normal bold 9px GoldfishBold, monospace'],
    ] as const)('uses the bundled browser font for %s', (name, expected) => {
        const format = flashLabelStyles[name];
        expect(flashLabelFallbackFont(format.face, format)).toBe(expected);
    });

    it('uses the resolved face, size and italic overrides of an XML field', () => {
        expect(
            flashLabelFallbackFont('ubuntu-bold', {
                ...flashLabelStyles.u_regular,
                fontSize: 14,
                italic: true,
            }),
        ).toBe('italic bold 14px Ubuntu, sans-serif');
    });
});
