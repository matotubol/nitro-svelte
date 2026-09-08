import { describe, expect, it } from 'vitest';
import { themeVariables } from '#base/theme/selection';
import { SCROLLBAR_SKINS, scrollbarBindings, scrollbarVariables } from '../scrollbar';

describe('scrollbar theme inheritance', () => {
    it('uses the Illumina dark art with 9px tracks and no arrow buttons', () => {
        const variables = scrollbarVariables('illuminaDark');
        expect(variables).toContain('scrollbar-illumina-dark/vertical-thumb.png');
        expect(variables).toContain('scrollbar-illumina-dark/vertical-track.png');
        expect(variables).toContain('--skin-scrollbar-size:9px');
        expect(variables).toContain('--skin-scrollbar-horizontal-size:9px');
        expect(variables).toContain('--skin-scrollbar-horizontal-buttons:none');
        expect(variables).toContain('--skin-scrollbar-vertical-buttons:none');
    });
    it('supports a scoped scrollbar, numeric zero and unrelated nested family overrides', () => {
        expect(themeVariables({ scrollbar: 0 })).toBe(scrollbarVariables(0));
        expect(themeVariables({ button: 2 })).not.toContain('--skin-scrollbar-');
        expect(themeVariables({ button: 2, scrollbar: 100 })).toContain(
            scrollbarVariables(100),
        );
        expect(scrollbarBindings()).toContain(
            '--scroll-size:var(--skin-scrollbar-size,17px)',
        );
    });

    it('resets every property when switching out of the narrow, arrowless skin', () => {
        const keys = Object.keys(SCROLLBAR_SKINS[3]).sort();
        for (const variant of [0, 1, 3, 100, 'illuminaDark'] as const) {
            expect(Object.keys(SCROLLBAR_SKINS[variant]).sort()).toEqual(keys);
            // Ancestors cannot resolve viewport-local variables during CSS inheritance.
            expect(scrollbarVariables(variant)).not.toContain('var(--scroll-');
        }
        expect(scrollbarVariables(100)).toContain('--skin-scrollbar-size:9px');
        expect(scrollbarVariables(100)).toContain(
            '--skin-scrollbar-vertical-buttons:none',
        );
        expect(scrollbarVariables(0)).toContain('--skin-scrollbar-size:17px');
        expect(scrollbarVariables(0)).toContain(
            '--skin-scrollbar-vertical-buttons:block',
        );
        expect(scrollbarVariables(0)).toContain('--skin-scrollbar-vertical-slice:2 0');
    });

    it('preserves native artwork rendering for classic, repeating and narrow thumbs', () => {
        expect(scrollbarVariables(0)).toContain('0-default-fill.png');
        expect(scrollbarVariables(0)).toContain('0-pressed-fill.png');
        expect(scrollbarVariables(3)).toContain(
            '--skin-scrollbar-vertical-repeat:stretch repeat',
        );
        expect(scrollbarVariables(3)).toContain(
            '--skin-scrollbar-vertical-hover-background:none',
        );
        expect(scrollbarVariables(100)).toContain(
            '--skin-scrollbar-vertical-repeat:stretch',
        );
        expect(scrollbarVariables(100)).toContain(
            '--skin-scrollbar-vertical-slice:4 0 fill',
        );
        expect(scrollbarVariables(100)).toContain('--skin-scrollbar-horizontal-cap:5');
    });
});
