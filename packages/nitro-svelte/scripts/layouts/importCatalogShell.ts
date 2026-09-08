import { readFile, writeFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    parseAttributeValue: true,
});
const read = async (name: string) =>
    parser.parse(
        await readFile(new URL(`./sources/${name}.xml`, import.meta.url), 'utf8'),
    ).layout;
const shell = await read('catalogShell');
const frame = shell.window.frame;
const children = frame.children;
const rect = (node: Record<string, number>) =>
    Object.fromEntries(['x', 'y', 'width', 'height'].map(key => [key, node[key]]));
const named = (nodes: any[], name: string) => nodes.find(node => node.name === name);
const navigation = named(children.container, 'navigationContainer');
const tabs = await read('tabContext3');
const scroll = await read('scrollableList3');
const output = {
    width: shell.width,
    height: shell.height,
    margins: Object.fromEntries(
        frame.variables.var.map((v: any) => [v.key.replace('margin_', ''), v.value]),
    ),
    regions: {
        tabs: rect(children.tab_context),
        header: rect(children.background),
        search: rect(children.border),
        navigation: rect(navigation),
        page: rect(named(children.container, 'layoutContainer')),
    },
    tabSelector: {
        left: tabs.window.tab_selector.x,
        right: tabs.width - tabs.window.tab_selector.x - tabs.window.tab_selector.width,
        height: tabs.window.tab_selector.height,
    },
    tab: rect(children.tab_context.children.tab_button),
    navigationList: rect(navigation.children.scrollable_itemlist_vertical),
    scrollbarWidth: scroll.window.scrollbar_vertical.width,
};
const text =
    '// Generated from catalogShell.xml, tabContext3.xml and scrollableList3.xml.\nexport const catalogShell = ' +
    JSON.stringify(output, null, 4) +
    ' as const;\n';
const destination = new URL(
    '../../src/features/catalog/layouts/catalogShell.ts',
    import.meta.url,
);
if (process.argv.includes('--check')) {
    if ((await readFile(destination, 'utf8')).replace(/\r\n/g, '\n') !== text)
        throw new Error('Catalog shell XML output is stale');
} else await writeFile(destination, text);

const product = await read('productViewWidget');
const controls = product.window.container.children;
const preview = {
    width: product.width,
    height: product.height,
    regions: Object.fromEntries(
        [
            ...controls.container_button,
            ...controls.region.filter((node: any) =>
                node.name.startsWith('toggle_preview_'),
            ),
        ].map((node: any) => [
            node.name,
            { ...rect(node), horizontal: 'end', vertical: 'start' },
        ]),
    ),
};
const previewText =
    '// Generated from productViewWidget.xml by importCatalogShell.ts.\nexport const productPreviewLayout = ' +
    JSON.stringify(preview, null, 4) +
    ' as const;\n';
const previewDestination = new URL(
    '../../src/ui/room/productPreviewLayout.generated.ts',
    import.meta.url,
);
if (process.argv.includes('--check')) {
    if (
        (await readFile(previewDestination, 'utf8')).replace(/\r\n/g, '\n') !==
        previewText
    )
        throw new Error('Product preview XML output is stale');
} else await writeFile(previewDestination, previewText);

const spaces = await read('catalogSpaces');
const spaceChildren = spaces.window.container.children.container;
const groups = named(spaceChildren, 'spacesNewWidget');
const spacesOutput = {
    width: spaces.width,
    height: spaces.height,
    regions: {
        preview: rect(named(spaceChildren, 'roomPreviewWidget')),
        tabs: { ...rect(groups.children.selector), y: groups.y },
        offers: {
            ...rect(groups.children.border),
            y: groups.y + groups.children.border.y,
        },
        purchase: rect(named(spaceChildren, 'purchaseWidget')),
    },
};
const spacesText =
    '// Generated from catalogSpaces.xml by importCatalogShell.ts.\nexport const catalogSpacesLayout = ' +
    JSON.stringify(spacesOutput, null, 4) +
    ' as const;\n';
const spacesDestination = new URL(
    '../../src/features/catalog/layouts/catalogSpacesLayout.ts',
    import.meta.url,
);
if (process.argv.includes('--check')) {
    if (
        (await readFile(spacesDestination, 'utf8')).replace(/\r\n/g, '\n') !==
        spacesText
    )
        throw new Error('Catalog spaces XML output is stale');
} else await writeFile(spacesDestination, spacesText);
