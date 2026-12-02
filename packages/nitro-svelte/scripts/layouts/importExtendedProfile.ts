import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { readXmlLayout } from './xmlRegions';

const { values } = parseArgs({
    options: { source: { type: 'string' }, check: { type: 'boolean' } },
});
const root = new URL('../../', import.meta.url);
const layouts = [
    [
        'habbo-window-manager-com/habbo_window_layout_button_shiny_xml.xml',
        'shinyButtonLabel',
        'runtime/windows/shinyButtonLabel',
        'shinyButtonLabel',
    ],
    [
        'habbo-window-manager-com/simple_alert_xml.xml',
        'simpleAlert',
        'runtime/windows/simpleAlertLayout',
        'simpleAlertLayout',
    ],
    [
        'habbo-window-manager-com/habbo_window_alert_xml.xml',
        'friendBarAlert',
        'runtime/windows/alertLayout',
        'alertLayout',
    ],
    [
        'habbo-window-manager-com/habbo_window_confirm_xml.xml',
        'windowConfirm',
        'runtime/windows/confirmLayout',
        'confirmLayout',
    ],
    [
        'habbo-groups-com/new_extended_profile.xml',
        'extendedProfile',
        'features/user/profile/profileLayout',
        'profileLayout',
    ],
    [
        'habbo-room-ui-com/user_view.xml',
        'infostandPlayer',
        'features/room/infostand/playerLayout',
        'playerLayout',
    ],
    [
        'habbo-groups-com/extended_profile_badge_details.xml',
        'profileBadgeDetails',
        'features/user/profile/badgeDetailsLayout',
        'badgeDetailsLayout',
    ],
    [
        'habbo-room-ui-com/badge_details.xml',
        'infostandBadgeDetails',
        'features/room/infostand/badgeDetailsLayout',
        'badgeDetailsLayout',
    ],
] as const;
const local = (file: string) => new URL(file, root);

// --source points to the unpacked hab/generated directory. The regular import
// and build both work from the vendored XML, without the original installation.
async function importFile(from: string, to: URL) {
    if (!values.source) return;
    const original = join(resolve(values.source), from);
    if (values.check) {
        if (!(await readFile(original)).equals(await readFile(to)))
            throw new Error('Export differs from ' + from);
    } else await copyFile(original, to);
}

for (const [original, sourceName, destination, symbol] of layouts) {
    const source = local('scripts/layouts/sources/' + sourceName + '.xml');
    await importFile(original, source);
    const window = await readXmlLayout(source, true);
    const keys = Object.keys(window.regions);
    // Rows repeat nested field names. Preserve their exact XML paths and order.
    const relationships = keys
        .filter(key => /\/relationship_(heart|smile|bobba)$/.test(key))
        .map(row => {
            const name = row.slice(row.lastIndexOf('_') + 1);
            const field = (suffix: string) => {
                const key = keys.find(
                    key => key.startsWith(row + '/') && key.endsWith('/' + suffix),
                );
                if (!key) throw new Error('Missing ' + suffix + ' in ' + row);
                return key;
            };
            const icon = field('static_bitmap1');
            return sourceName === 'extendedProfile'
                ? {
                      name,
                      row,
                      icon,
                      border: field('border2'),
                      link: field(name + '_friend_name_link_region'),
                      text: field(name + '_friend_name_link_text'),
                      head: field(name + '_head'),
                      summary: field(name + '_txt'),
                  }
                : {
                      name,
                      row,
                      icon,
                      link: field(name + '_randomusername'),
                      others: field(name + '_others'),
                  };
        });
    const layout = relationships.length ? { ...window, relationships } : window;
    const target = local('src/' + destination + '.generated.ts');
    const output =
        '// Generated from ' +
        sourceName +
        '.xml by scripts/layouts/importExtendedProfile.ts.\n' +
        'export const ' +
        symbol +
        ' = ' +
        JSON.stringify(layout, null, 4) +
        ' as const;\n';
    if (values.check) {
        if ((await readFile(target, 'utf8')).replace(/\r\n/g, '\n') !== output)
            throw new Error(sourceName + ' layout is stale');
    } else await writeFile(target, output);
}

const flash = 'public/assets/flash/';
for (const name of [
    'relationship_status_heart',
    'relationship_status_smile',
    'relationship_status_bobba',
    'extended_profile_rooms',
    'extended_profile_icon_level',
    'badge_rarity_badges_emblem',
    'extended_profile_block_icon',
    'extended_profile_frank_stop',
    'placeholder_avatar_cropped_png',
    'placeholder_avatar_head_cropped_png',
]) {
    await importFile(
        'habbo-window-manager-com/' + name + '.png',
        local(flash + 'profile/icons/' + name + '.png'),
    );
}
for (const [from, to] of [
    ['habbo-room-ui-com/icon_home', 'house_icon'],
    ['habbo-window-manager-com/sticker_croco', 'sticker-croco'],
    ['habbo-window-manager-com/common_small_pen', 'pencil-icon'],
])
    await importFile(from + '.png', local(flash + 'infostand/' + to + '.png'));
