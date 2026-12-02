import { readFile, writeFile } from 'node:fs/promises';
import { checkGeneratedLayout } from './importLayouts';
import { readXmlLayout } from './xmlRegions';

const source = new URL('./sources/', import.meta.url);
const widget = (name: string) =>
    new URL('catalogForumWidgets/' + name + '.xml', source);
const page = await readXmlLayout(new URL('catalogPages/guild_forum.xml', source), true);
const selector = await readXmlLayout(widget('guildSelectorWidget'), true);
const option = await readXmlLayout(widget('guild_selector_widget_item'), true);
const purchase = await readXmlLayout(widget('purchaseWidget'), true);
const price = await readXmlLayout(widget('priceDisplayWidget'), true, {
    windowChildren: true,
});

// Preserve widget-local rectangles. The catalog positions the widget, then the
// widget lays out its children in its own coordinate system.
function pageRegion(name: string) {
    const field = page.regions[name];
    if (!field) throw new Error('Missing guild forum region: ' + name);
    const verticalParam = (field.params ?? 0) & 0xc00;
    return {
        ...field,
        ...(verticalParam === 0x400
            ? { vertical: 'end' }
            : verticalParam === 0x800
              ? { vertical: 'stretch' }
              : {}),
    };
}
const layout = {
    page: {
        width: page.width,
        height: page.height,
        article: pageRegion('ctlg_description'),
        teaser: Object.values(page.regions).find(r => r.tag === 'static_bitmap'),
        price: pageRegion('simplePriceWidget'),
        selector: pageRegion('guildForumSelectorWidget'),
        badge: pageRegion('guildBadgeViewWidget'),
        warning: pageRegion('warningWidget'),
        warningText: page.regions['warningWidget/warning_text'],
        purchase: pageRegion('purchaseWidget'),
    },
    priceBox: price.regions.border1,
    selector: {
        width: selector.width,
        height: selector.height,
        list: selector.regions.guild_selector,
        empty: selector.regions.members_only,
        message: selector.regions['members_only/text1'],
        find: selector.regions['members_only/find_groups_button'],
    },
    option: {
        width: option.width,
        height: option.height,
        name: option.regions.guild_name,
        colors: option.regions.guild_colors,
    },
    purchase: {
        width: purchase.width,
        height: purchase.height,
        info: purchase.regions.selection_information,
        infoText: purchase.regions['selection_information/text1'],
        buttons: purchase.regions.default_buttons,
        buy: purchase.regions['default_buttons/buy_button'],
        label: purchase.regions['default_buttons/buy_button/purchase_label'],
    },
};
const output =
    '// Generated from layout_guild_forum and its Habbo catalog widget XML.\nexport const catalogForumLayout = ' +
    JSON.stringify(
        layout,
        (_key, value: unknown) => {
            if (value === undefined)
                throw new Error('Missing guild forum layout element.');
            return value;
        },
        4,
    ) +
    ' as const;\n';
const target = new URL(
    '../../src/features/catalog/layouts/catalogForumLayout.generated.ts',
    import.meta.url,
);
if (process.argv.includes('--check'))
    checkGeneratedLayout(await readFile(target, 'utf8'), output);
else await writeFile(target, output);
