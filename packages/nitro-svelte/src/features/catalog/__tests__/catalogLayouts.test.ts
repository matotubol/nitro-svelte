import { describe, expect, it } from 'vitest';
import { catalogLayoutLoader } from '../catalogLayouts';

describe('catalog layout dispatch', () => {
    it('loads the surface layout', async () => {
        expect((await catalogLayoutLoader('spaces_new')!()).default).toBeTypeOf(
            'function',
        );
    }, 15000);
    it('supports the clothing product widget layout', async () => {
        expect(catalogLayoutLoader('clothing')).toBe(
            catalogLayoutLoader('default_3x3'),
        );
        expect((await catalogLayoutLoader('clothing')!()).default).toBeTypeOf(
            'function',
        );
    }, 15000);
    it('loads the supported layout on demand', async () => {
        const load = catalogLayoutLoader('default_3x3');
        expect(load).toBeTypeOf('function');
        expect((await load!()).default).toBeTypeOf('function');
    }, 15000);

    it.each([
        'pets',
        'trophies',
        'badge_display',
        'frontpage4',
        'default_3x3_color_grouping',
        'default_3x2',
        'unknown',
        '__proto__',
    ])('does not silently substitute default for %s', code => {
        expect(catalogLayoutLoader(code)).toBeUndefined();
    });
});
