import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readIconAtlas, readXmlLayout } from './xmlRegions';

const { values } = parseArgs({
    options: { source: { type: 'string' }, check: { type: 'boolean' } },
});
const local = (path: string) => new URL(path, import.meta.url);
const room = 'habbo-room-ui-com/';
const manager = 'habbo-window-manager-com/';

async function importFile(name: string, target: URL) {
    if (!values.source) return;
    const source = join(resolve(values.source), name);
    if (values.check) {
        if (!(await readFile(source)).equals(await readFile(target)))
            throw new Error('Export differs from ' + name);
    } else await copyFile(source, target);
}
for (const [original, name] of [
    [room + 'avatar_menu_widget', 'avatarMenu'],
    [room + 'own_avatar_menu', 'ownAvatarMenu'],
    [room + 'own_avatar_decorating', 'ownAvatarDecorating'],
    [room + 'minimized_menu', 'avatarMenuMinimized'],
    [room + 'avatar_info_widget', 'avatarInfo'],
    [room + 'instant_friend_request', 'friendRequest'],
    [manager + 'habbo_window_layout_bubble_xml', 'avatarMenuBubble'],
    [manager + 'habbo_skin_icon_set_xml', 'avatarMenuIconSkin'],
])
    await importFile(original + '.xml', local('./sources/' + name + '.xml'));

const read = (name: string, windowChildren = false) =>
    readXmlLayout(local('./sources/' + name + '.xml'), true, {
        tags: true,
        windowChildren,
    });
type Layout = Awaited<ReturnType<typeof read>>;
type Region = Layout['regions'][string];
const rect = ({ x, y, width, height }: Region) => ({ x, y, width, height });
const field = (r: Region) => ({ ...rect(r), tag: r.tag, style: r.style, text: r.text });
const control = (r: Region) => ({ ...rect(r), style: r.style, color: r.color });
function required(layout: Layout, key: string) {
    const r = layout.regions[key];
    if (!r) throw new Error('Missing window field ' + key);
    return r;
}
function direct(layout: Layout, path: string) {
    const prefix = path + '/';
    return Object.entries(layout.regions).filter(
        ([key]) => key.startsWith(prefix) && !key.slice(prefix.length).includes('/'),
    );
}
const icon = (r: Region) => ({
    ...rect(r),
    style: r.style,
    direction: r.tags,
    color: r.color,
});
const pointerLayout = await read('avatarMenuBubble', true);
const inset = required(pointerLayout, 'content_area');
const insets = {
    left: inset.x,
    top: inset.y,
    right: pointerLayout.width - inset.x - inset.width,
    bottom: pointerLayout.height - inset.y - inset.height,
};
const peer = await read('avatarMenu'),
    own = await read('ownAvatarMenu');
const list = 'border/buttons';
function menu(layout: Layout) {
    const get = (name: string) => required(layout, name);
    return {
        width: layout.width,
        height: layout.height,
        color: layout.color,
        margins: Object.fromEntries(
            Object.keys(insets).map(key => [
                key,
                Number(layout.variables?.['margin_' + key]),
            ]),
        ),
        header: rect(get('border/profile_link')),
        name: field(get('border/profile_link/name')),
        relationship: layout.regions['border/profile_link/relationship_status']
            ? rect(get('border/profile_link/relationship_status'))
            : null,
        divider: control(get('border/background2')),
        buttons: rect(get(list)),
        spacing: Number(get(list).variables?.spacing),
        minimize: rect(get('border/minimize')),
        minimizeIcon: icon(get('border/minimize/icon')),
        actions: direct(layout, list)
            .filter(([, r]) => r.tag === 'container')
            .map(([key, row]) => {
                const button = get(key + '/button'),
                    label = get(key + '/button/label');
                const arrow = layout.regions[key + '/button/icon'];
                const vip = layout.regions[key + '/button/icon_vip'];
                const image = direct(layout, key + '/button').find(
                    ([, r]) => r.tag === 'static_bitmap',
                )?.[1];
                return {
                    name: key.slice(list.length + 1),
                    caption: label.caption,
                    row: rect(row),
                    button: control(button),
                    label: field(label),
                    moderate: button.tags === 'moderate',
                    arrow: arrow && icon(arrow),
                    vip: vip && icon(vip),
                    image: image && {
                        ...rect(image),
                        asset: image.variables?.asset_uri,
                    },
                };
            }),
    };
}
function grid(layout: Layout, name: string) {
    const path = list + '/' + name,
        region = required(layout, path);
    return {
        ...rect(region),
        spacing: Number(region.variables?.spacing),
        items: direct(layout, path).map(([key, cell]) => {
            const button = required(layout, key + '/button');
            const [childName, child] = direct(layout, key + '/button')[0];
            const cellName = key.slice(path.length + 1);
            return {
                name: cellName,
                id:
                    name === 'signs_grid'
                        ? Number(cellName.slice(5))
                        : Number(child.caption),
                cell: rect(cell),
                button: control(button),
                ...(child.tag === 'text'
                    ? { label: { ...field(child), caption: child.caption } }
                    : {
                          bitmap: {
                              ...rect(child),
                              asset:
                                  child.variables?.asset_uri ??
                                  childName.slice(childName.lastIndexOf('/') + 1),
                          },
                      }),
            };
        }),
    };
}
const mini = await read('avatarMenuMinimized'),
    hover = await read('avatarInfo'),
    request = await read('friendRequest');
const icons = await readIconAtlas(
    local('./sources/avatarMenuIconSkin.xml'),
    [4, 5, 6, 7, 8, 14, 21, 22],
);
const result = {
    peer: menu(peer),
    own: menu(own),
    minimized: {
        width: mini.width,
        height: mini.height,
        region: rect(required(mini, 'minimize')),
        icon: icon(required(mini, 'minimize/icon')),
        margin: Number(mini.variables?.margin_left),
    },
    signsGrid: grid(own, 'signs_grid'),
    relationshipsGrid: grid(peer, 'relationship_grid'),
    icons,
    pointer: rect(required(pointerLayout, 'down')),
    insets,
    hover,
    request,
    decorating: await read('ownAvatarDecorating'),
};
for (const file of [
    'relationship_status_none',
    'relationship_status_heart',
    'relationship_status_smile',
    'relationship_status_bobba',
])
    await importFile(
        manager + file + '.png',
        local('../../public/assets/flash/profile/icons/' + file + '.png'),
    );
for (const file of ['habbo_icons_png', 'pursearea_duckets_icon'])
    await importFile(
        manager + file + '.png',
        local('../../public/assets/images/layouts/' + file + '.png'),
    );
for (const item of result.signsGrid.items)
    if ('bitmap' in item && item.bitmap)
        await importFile(
            room + item.bitmap.asset + '.png',
            local('../../public/assets/images/layouts/' + item.bitmap.asset + '.png'),
        );
const destination = local(
    '../../src/features/room/avatarInfo/layouts/avatarMenuLayout.ts',
);
const output =
    '// Generated by scripts/layouts/importAvatarMenu.ts from the room and window XML exports.\nexport const avatarMenuLayout = ' +
    JSON.stringify(result, null, 4) +
    ' as const;\n';
if (values.check) {
    if ((await readFile(destination, 'utf8')).replace(/\r\n/g, '\n') !== output)
        throw new Error('Avatar menu XML output is stale');
} else await writeFile(destination, output);
