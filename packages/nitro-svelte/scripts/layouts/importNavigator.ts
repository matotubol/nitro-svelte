import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    parseAttributeValue: true,
});
const source = parser.parse(
    await readFile(new URL('./sources/navigator.xml', import.meta.url), 'utf8'),
).layout;
const frame = source.window.frame;
const roomInfo = parser.parse(
    await readFile(new URL('./sources/navigatorRoomInfo.xml', import.meta.url), 'utf8'),
).layout;
const regions: Record<string, { x: number; y: number; width: number; height: number }> =
    {};
const wanted = new Set([
    'white_background',
    'left_pane',
    'right_pane',
    'search_tools',
    'block_results',
    'create_room_border',
    'random_room_border',
    'top_view_select_tab_context',
    'temp_back',
    'quicklinks_list',
    'filter_type_drop_menu',
    'refreshButtonContainer',
]);
function visit(node: Record<string, any>) {
    if (wanted.has(node.name))
        regions[node.name] = {
            x: node.x,
            y: node.y,
            width: node.width,
            height: node.height,
        };
    for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(v => typeof v === 'object' && visit(v));
        else if (value && typeof value === 'object') visit(value);
    }
}
visit(frame);
const output = {
    width: source.width,
    height: source.height,
    margins: Object.fromEntries(
        frame.variables.var.map((v: any) => [v.key.replace('margin_', ''), v.value]),
    ),
    regions,
    roomInfo: { width: roomInfo.width, height: roomInfo.height },
};
const text =
    '// Generated from scripts/layouts/sources/navigator.xml.\nexport const navigatorLayout = ' +
    JSON.stringify(output, null, 4) +
    ' as const;\n';
const destination = new URL(
    '../../src/features/navigator/layouts/navigatorLayout.ts',
    import.meta.url,
);
await mkdir(new URL('../../src/features/navigator/layouts/', import.meta.url), {
    recursive: true,
});
if (process.argv.includes('--check')) {
    if ((await readFile(destination, 'utf8')).replace(/\r\n/g, '\n') !== text)
        throw new Error('Navigator XML output is stale');
} else await writeFile(destination, text);
