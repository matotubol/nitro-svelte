import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { readXmlLayout } from './xmlRegions';

const source = (name: string) => new URL('./sources/' + name + '.xml', import.meta.url);
const left = await readXmlLayout(source('toolbar'), true, { tags: true });
const right = await readXmlLayout(source('friendBar'), true, { tags: true });
const controls = await readXmlLayout(source('friendBarControls'), true, { tags: true });
const background = await readXmlLayout(source('toolbarBackground'), true);
type Region = (typeof left.regions)[string];
const rect = ({ x, y, width, height }: Region) => ({ x, y, width, height });

// Reuse the client's pixel-identical sprites under their existing asset names.
const sprites: Record<string, string> = {
    bottom_bar_logo: 'icons/habbo',
    bottom_bar_home: 'icons/house',
    bottom_bar_navigator: 'icons/rooms',
    bottom_bar_progression: 'icons/progression',
    bottom_bar_games: 'icons/game',
    bottom_bar_stories: 'icons/stories',
    bottom_bar_shop: 'icons/catalog',
    bottom_bar_buildersclub: 'icons/buildersclub',
    bottom_bar_inventory: 'icons/inventory',
    bottom_bar_memenu_bg: 'icons/me_bg',
    bottom_bar_memenu_circle: 'icons/me_circle',
    bottom_bar_wired_menu: 'icons/wired',
    bottom_bar_camera: 'icons/camera',
    friend_bar_all_friends: 'icons/friend_all',
    friend_bar_search_habbos: 'icons/friend_search',
    friend_bar_friendlist_chat: 'friends/icon-friendbar-chat',
    friend_bar_friendlist_go_room: 'friends/icon-friendbar-visit',
    friend_bar_friendlist_eye: 'friends/icon-profile',
};

function icon(regions: Record<string, Region>, path: string) {
    const region = regions[path];
    const caption = region.variables?.tool_tip_caption;
    const layers = Object.entries(regions)
        .filter(([key]) => key.slice(0, key.lastIndexOf('/')) === path)
        .map(([, child]) => {
            const asset = child.variables?.asset_uri;
            const file = typeof asset === 'string' ? sprites[asset] : null;
            if (!file && child.tag !== 'bitmap')
                throw new Error('Missing sprite ' + asset);
            const sprite = file
                ? '/assets/flash/' +
                  (file.startsWith('friends/') ? file : 'toolbar/' + file) +
                  '.png'
                : null;
            let bitmapX = 0;
            let bitmapY = 0;
            // The default static_bitmap pivot is top left. An explicit center
            // pivot truncates each half-difference to an integer, even when negative.
            if (sprite && child.variables?.pivot_point === 'center') {
                const png = readFileSync(
                    new URL('../../public' + sprite, import.meta.url),
                );
                bitmapX = Math.trunc((child.width - png.readUInt32BE(16)) / 2);
                bitmapY = Math.trunc((child.height - png.readUInt32BE(20)) / 2);
            }
            return {
                ...rect(child),
                sprite,
                bitmapX,
                bitmapY,
                etched: (child.tags ?? '').split(',').includes('#icon'),
                blend: child.blend ?? 1,
            };
        });
    return {
        ...rect(region),
        // Flash looks up caption.slice(2, caption.indexOf('}')). Two original
        // captions end in ')' and slice(2, -1) resolves those keys too.
        tooltip:
            typeof caption === 'string' ? caption.slice(2, caption.indexOf('}')) : '',
        layers,
    };
}

const icons = Object.fromEntries(
    Object.entries(left.regions)
        .filter(
            ([path, r]) => /^toolbar_items\/[^/]+$/.test(path) && r.tag === 'region',
        )
        .map(([path, r]) => [
            path.split('/')[1],
            {
                id: path.split('/')[1],
                ...icon(left.regions, path),
                visibility: r.tags
                    ?.split(',')
                    .filter(tag => tag.startsWith('VISIBLE_')),
            },
        ]),
);
const items = left.regions.toolbar_items;
const data = {
    height: left.height,
    itemsX: items.x,
    spacing: Number(items.variables?.spacing),
    divider: rect(left.regions['toolbar_items/line']),
    background: {
        height: background.height,
        color: background.color,
        style: background.style,
    },
    leftArrow: {
        ...rect(left.regions['arrow_container_left/collapse_left']),
        y: left.regions['arrow_container_left/collapse_left'].absoluteY,
    },
    leftExpand: {
        ...rect(left.regions['arrow_container_right/collapse_right']),
        y: left.regions['arrow_container_right/collapse_right'].absoluteY,
    },
    leftArrowBitmap: rect(
        left.regions['arrow_container_left/collapse_left/icons_toolbar_collapse_left'],
    ),
    leftArrowFrame: rect(left.regions.border5),
    friendHeight: right.height,
    friendTools: rect(right.regions.friendtools),
    friendList: rect(right.regions.list),
    friendSpacing: Number(right.regions.list.variables?.spacing),
    friendDivider: rect(right.regions['friendtools/line']),
    friendCollapse: rect(right.regions.collapse_right),
    friendExpand: rect(right.regions['friendtools/collapse_left']),
    friendArrowFrame: rect(right.regions['collapse_right/border1']),
};
const output =
    '// Generated from the bottom toolbar and friend bar XML by importToolbar.ts.\n' +
    'export const barLayout = ' +
    JSON.stringify(data, null, 4) +
    ' as const;\n' +
    'export const toolbarIcons = {\n' +
    Object.entries(icons)
        .map(([name, item]) => '    ' + name + ': ' + JSON.stringify(item) + ',')
        .join('\n') +
    '\n} as const;\n' +
    'export const friendTools = {\n' +
    ['icon_all_friends', 'icon_find_friends']
        .map(
            name =>
                '    ' +
                name +
                ': ' +
                JSON.stringify(icon(right.regions, 'friendtools/' + name)) +
                ',',
        )
        .join('\n') +
    '\n} as const;\n' +
    'export const friendControls = {\n' +
    ['btn_chat', 'btn_visit', 'button_profile']
        .map(
            name =>
                '    ' +
                name +
                ': ' +
                JSON.stringify(icon(controls.regions, name)) +
                ',',
        )
        .join('\n') +
    '\n} as const;\n';
const target = new URL(
    '../../src/app/toolbar/toolbarLayout.generated.ts',
    import.meta.url,
);
if (process.argv.includes('--check')) {
    if ((await readFile(target, 'utf8')).replace(/\r\n/g, '\n') !== output)
        throw new Error('Stale toolbar layout');
} else await writeFile(target, output);
