import { describe, expect, it } from 'vitest';
import { regionStyle } from '#base/ui/layout/layout';
import { catalogForumLayout } from '../layouts/catalogForumLayout.generated';
import { catalogPageRenderer } from '../layouts/catalogPageRenderer';
import {
    resolveCatalogLayout,
    catalogLayoutCodes,
} from '../layouts/catalogPageLayouts';
import { pageImage, pageText } from '../layouts/pageLocalization';
import type { CatalogPage } from '../catalogOffer';

// SELECT DISTINCT BINARY layout FROM catalog_pages WHERE has_content = 1 (Turbo).
// catalog:audit compares the active database independently of this regression fixture.
const turboLayouts = [
    'badge_display',
    'bots',
    'default_3x3',
    'default_3x3_color_grouping',
    'guild_forum',
    'guild_furni',
    'guilds',
    'info_loyalty',
    'marketplace',
    'marketplace_own_items',
    'petcustomization',
    'pets',
    'pets3',
    'recent_purchases',
    'sold_ltd_items',
    'soundmachine',
    'spaces_new',
    'trophies',
    'vip_buy',
];

describe('catalog layout dispatch', () => {
    it.each(turboLayouts)('recognizes Turbo content layout %s', code => {
        expect(resolveCatalogLayout(code)).toBeDefined();
    });
    it('loads every registered page through the view entry point', async () => {
        for (const code of catalogLayoutCodes) {
            const load = catalogPageRenderer(code)?.load;
            expect(load, code).toBeTypeOf('function');
            expect((await load?.())?.default, code).toBeTypeOf('function');
        }
    }, 30000);
    it('resolves explicit hotel and manifest aliases', () => {
        expect(resolveCatalogLayout('guild_furni')?.template).toBe(
            'guild_custom_furni',
        );
        expect(resolveCatalogLayout('guilds')?.template).toBe('guild_frontpage');
        expect(resolveCatalogLayout('frontpage4')?.template).toBe('frontpage_featured');
        expect(catalogPageRenderer('clothing')).toBe(
            catalogPageRenderer('default_3x3'),
        );
    });
    it.each(['', 'default_3x2', 'TROPHIES', 'unknown', 'constructor', '__proto__'])(
        'rejects unregistered %j',
        code => {
            expect(catalogPageRenderer(code)).toBeUndefined();
        },
    );
});

it('fits the tall guild forum template to the catalog pane using its Flash resize flags', () => {
    const { page, purchase } = catalogForumLayout;
    expect(regionStyle(page, page.article)).toContain('top:10px;bottom:124px;');
    expect(regionStyle(page, page.selector)).toContain('bottom:25px;height:85px;');
    expect(regionStyle(page, page.price)).toContain('bottom:91px;height:28px;');
    expect(regionStyle(page, page.warning)).toContain('bottom:30px;height:32px;');
    expect(regionStyle(page, page.purchase)).toContain('bottom:0px;height:30px;');
    expect(purchase.buy).toMatchObject({ x: 185, width: 170, height: 24 });
});

describe('page localization', () => {
    function page(layoutCode: string): CatalogPage {
        return {
            pageId: 1,
            layoutCode,
            textDatas: ['first\r\nline', 'second'],
            imageDatas: ['banner', 'teaser', 'extra'],
            offers: [],
            frontPageItems: [],
            acceptSeasonCurrencyAsCredits: false,
        };
    }
    it('resolves the same text slot differently according to the database layout', () => {
        expect(pageText(page('default_3x3'), 'catalog.header.description')).toBe(
            'first\nline',
        );
        expect(
            pageText(page('info_loyalty'), 'catalog.header.description'),
        ).toBeUndefined();
        expect(pageText(page('info_loyalty'), 'ctlg_description')).toBe('first\nline');
        expect(pageText(page('trophies'), 'trophy.enscription')).toBe('second');
        expect(pageText(page('pets3'), 'ctlg_text_1')).toBe('second');
    });
    it('keeps frontpage4 localization when its window uses frontpage_featured', () => {
        expect(pageText(page('frontpage4'), 'ctlg_txt1')).toBe('first\nline');
        expect(pageImage(page('frontpage4'), 'ctlg_special_img')).toBeUndefined();
    });
});
