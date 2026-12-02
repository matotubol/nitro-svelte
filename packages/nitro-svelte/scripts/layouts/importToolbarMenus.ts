import { readFile, writeFile } from 'node:fs/promises';
import { readXmlLayout } from './xmlRegions';

const buttons: Record<string, object> = {};
const frames: Record<string, object> = {};
for (const name of ['meMenu', 'progressionMenu']) {
    const frame = await readXmlLayout(
        new URL('./sources/' + name + '.xml', import.meta.url),
        true,
    );
    const { regions } = frame;
    const list = Object.values(regions).find(region => region.tag === 'boxsizer');
    const spacer = Object.entries(regions).find(([path]) =>
        path.endsWith('/spacer'),
    )?.[1];
    if (!list || !spacer) throw new Error('Missing menu boxsizer or spacer in ' + name);
    frames[name] = {
        height: frame.height,
        style: frame.style,
        tint: frame.color,
        left: list.absoluteX + Number(list.variables?.padding_horizontal),
        top: list.absoluteY + Number(list.variables?.padding_vertical),
        spacing: Number(list.variables?.spacing),
        spacer: spacer.width,
    };
    for (const [path, caption] of Object.entries(regions)) {
        if (!path.endsWith('/field_text')) continue;
        const parent = path.slice(0, -'/field_text'.length);
        const id = parent.slice(parent.lastIndexOf('/') + 1);
        const icon = Object.entries(regions).find(
            ([key]) => key.startsWith(parent + '/') && key.endsWith('_icon_color'),
        )?.[1];
        if (!icon || !regions[parent]) throw new Error('Incomplete toolbar item ' + id);
        buttons[id] = { box: regions[parent], icon, caption };
    }
}
const out =
    '// Generated from the toolbar menu XML by importToolbarMenus.ts.\nexport const menuFrames = ' +
    JSON.stringify(frames, null, 4) +
    ' as const;\nexport const menuItems = {\n' +
    Object.entries(buttons)
        .map(([key, item]) => '    ' + key + ': ' + JSON.stringify(item) + ',')
        .join('\n') +
    '\n} as const;\n';
const target = new URL('../../src/app/toolbar/menuItems.generated.ts', import.meta.url);
if (process.argv.includes('--check')) {
    if ((await readFile(target, 'utf8')).replace(/\r\n/g, '\n') !== out)
        throw new Error('Stale toolbar menus');
} else await writeFile(target, out);
