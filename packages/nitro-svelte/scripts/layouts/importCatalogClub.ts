import { readFile, writeFile } from 'node:fs/promises';
import { checkGeneratedLayout, parseLayoutXml, rectangle } from './importLayouts';

type Node = Record<string, unknown>;
function children(group: unknown): Node[] {
    if (!group || typeof group !== 'object') return [];
    return Object.values(group)
        .flat()
        .filter(
            (node): node is Node =>
                node !== null && typeof node === 'object' && !Array.isArray(node),
        );
}

async function regions(file: string) {
    const source = new URL('./sources/' + file, import.meta.url);
    const layout = parseLayoutXml(await readFile(source, 'utf8'));
    const elements = new Map<string, ReturnType<typeof rectangle>>();
    function visit(node: Node, x: number, y: number, path: string) {
        const rect = rectangle(node, path);
        rect.x += x;
        rect.y += y;
        const key = typeof node.name === 'string' ? node.name : path;
        elements.set(key, rect);
        for (const [i, child] of children(node.children).entries())
            visit(child, rect.x, rect.y, key + '/' + i);
    }
    const [root] = children(layout.window);
    visit({ ...root, x: '0', y: '0' }, 0, 0, 'root');
    return (name: string) => {
        const region = elements.get(name);
        if (!region) throw new Error('Missing ' + name + ' in ' + file);
        return region;
    };
}

const page = await regions('catalogPages/vip_buy.xml');
const row = await regions('vipBuyItem.xml');
const gifts = await regions('catalogPages/club_gifts.xml');
const gift = await regions('clubGiftItem.xml');
const layout = {
    page: {
        ...page('ctlg_vip_buy'),
        teaser: page('ctlg_teaserimg_1'),
        title: page('vip_title'),
        info: page('vip_info'),
        list: page('item_list_vip'),
        footer: page('hccenter_link'),
    },
    row: {
        ...row('root'),
        fill: row('root/0'),
        header: row('root/1'),
        badge: row('vip_icon'),
        title: row('item_header'),
        price: row('item_price'),
        buy: row('item_buy'),
    },
    gifts: {
        ...gifts('ctlg_presents'),
        intro: gifts('info_text'),
        list: gifts('gift_list'),
        footer: gifts('past_club_days'),
    },
    gift: {
        ...gift('root'),
        image: gift('image_container'),
        badge: gift('vip_icon'),
        name: gift('gift_name'),
        description: gift('gift_desc'),
        requirement: gift('months_required'),
        select: gift('select_button'),
    },
};
const result =
    '// Generated from the Flash HC catalog pages and row templates.\nexport const catalogClubLayout = ' +
    JSON.stringify(layout, null, 4) +
    ' as const;\n';
const target = new URL(
    '../../src/features/catalog/layouts/catalogClubLayout.generated.ts',
    import.meta.url,
);
if (process.argv.includes('--check'))
    checkGeneratedLayout(await readFile(target, 'utf8'), result);
else await writeFile(target, result);
