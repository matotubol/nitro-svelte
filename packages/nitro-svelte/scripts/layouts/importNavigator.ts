import { readFile, writeFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';

type XmlNode = Record<string, unknown>;

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    parseAttributeValue: true,
});

function isNode(value: unknown): value is XmlNode {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nodes(value: unknown): XmlNode[] {
    return (Array.isArray(value) ? value : [value]).filter(isNode);
}

function required(node: XmlNode | undefined, name: string): XmlNode {
    if (!node) throw new Error(`Navigator XML is missing ${name}`);
    return node;
}

function child(node: XmlNode, tag: string, name?: string): XmlNode {
    const parent = required(nodes(node.children)[0], 'children');
    return required(
        nodes(parent[tag]).find(element => !name || element.name === name),
        name ?? tag,
    );
}

function variable(node: XmlNode, key: string): unknown {
    const variables = required(nodes(node.variables)[0], 'variables');
    return required(
        nodes(variables.var).find(entry => entry.key === key),
        key,
    ).value;
}

function number(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value))
        throw new Error(`Expected a number in Navigator XML, got ${String(value)}`);
    return value;
}

function rect(node: XmlNode) {
    return {
        x: number(node.x),
        y: number(node.y),
        width: number(node.width),
        height: number(node.height),
    };
}

// Flash casts color attributes to unsigned ARGB. An extra leading byte in the
// exported XML is truncated just as it is by the React template importer.
function rgb(node: XmlNode): string {
    return `#${(number(node.color) & 0xffffff).toString(16).padStart(6, '0')}`;
}

function bitmap(node: XmlNode) {
    const name = variable(node, 'asset_uri');
    if (typeof name !== 'string') throw new Error('Expected a Navigator bitmap name');
    return { ...rect(node), src: `/assets/images/layouts/${name}.png` };
}

async function readLayout(filename: string): Promise<XmlNode> {
    const parsed: unknown = parser.parse(
        await readFile(new URL(`./sources/${filename}.xml`, import.meta.url), 'utf8'),
    );
    const document = required(nodes(parsed)[0], filename);
    return required(nodes(document.layout)[0], 'layout');
}

const source = await readLayout('navigator');
const frame = required(nodes(nodes(source.window)[0]?.frame)[0], 'frame');
const info = await readLayout('navigatorRoomInfo');
const width = number(source.width);
const height = number(source.height);
const margins = {
    left: number(variable(frame, 'margin_left')),
    top: number(variable(frame, 'margin_top')),
    right: number(variable(frame, 'margin_right')),
    bottom: number(variable(frame, 'margin_bottom')),
};

const leftPane = child(frame, 'border', 'left_pane');
const rightPane = child(frame, 'container', 'right_pane');
const background = child(frame, 'border');
const whiteBackground = child(frame, 'container', 'white_background');
const tabDivider = child(frame, 'static_bitmap');
const tabs = child(frame, 'tab_context', 'top_view_select_tab_context');
const tab = child(tabs, 'tab_button', 'top_view_select_tab_button');
const toggleLinks = child(frame, 'region', 'temp_back');
const linkHeader = child(child(leftPane, 'region', 'left_pane_hide'), 'border');
const linkHeaderContent = child(linkHeader, 'container', 'left_hide_container');
const links = child(leftPane, 'scrollable_itemlist_vertical', 'quicklinks_list');
const removeLink = child(
    child(links, 'region', 'quick_link'),
    'container_button',
    'remove_quick_link',
);

const search = child(rightPane, 'container', 'search_tools');
const refresh = child(search, 'container', 'refreshButtonContainer');
const refreshButton = child(refresh, 'button', 'refreshButton');
const results = child(rightPane, 'scrollable_itemlist_vertical', 'block_results');

function action(name: 'create' | 'random' | 'promote') {
    const border = child(rightPane, 'border', `${name}_room_border`);
    const button = child(border, 'region', `${name}_room`);
    return {
        ...rect(border),
        skin: number(border.style),
        button: rect(button),
        image: bitmap(child(button, 'static_bitmap')),
        label: rect(child(button, 'text')),
    };
}

const output = {
    width,
    height,
    margins,
    content: {
        width: width - margins.left - margins.right,
        height: height - margins.top - margins.bottom,
    },
    frame: {
        skin: number(frame.style),
        tint: rgb(frame),
        minHeight: number(frame.height_min),
    },
    regions: {
        background: {
            ...rect(background),
            skin: number(background.style),
            tint: rgb(background),
        },
        leftPane: rect(leftPane),
        rightPane: rect(rightPane),
        results: rect(results),
        search: rect(search),
        tabs: rect(tabs),
        tabDivider: rect(tabDivider),
        whiteBackground: { ...rect(whiteBackground), color: rgb(whiteBackground) },
    },
    tab: { ...rect(tab), skin: number(tab.style) },
    links: {
        toggle: {
            ...rect(toggleLinks),
            image: bitmap(child(toggleLinks, 'static_bitmap')),
        },
        header: {
            ...rect(linkHeader),
            tint: rgb(linkHeader),
            skin: number(linkHeader.style),
        },
        headerImage: bitmap(child(linkHeaderContent, 'static_bitmap')),
        headerLabel: rect(child(linkHeaderContent, 'text')),
        list: { ...rect(links), skin: number(links.style) },
        removeImage: bitmap(child(removeLink, 'static_bitmap')),
    },
    search: {
        filter: rect(child(search, 'dropmenu', 'filter_type_drop_menu')),
        input: {
            ...rect(child(search, 'border')),
            skin: number(child(search, 'border').style),
        },
        refresh: {
            ...rect(refresh),
            height: number(refreshButton.height),
            skin: number(refreshButton.style),
            tint: rgb(refreshButton),
        },
    },
    results: {
        skin: number(results.style),
        spacing: number(variable(results, 'spacing')),
    },
    actions: {
        create: action('create'),
        random: action('random'),
        promote: action('promote'),
    },
    roomInfo: { width: number(info.width), height: number(info.height) },
};

const text =
    '// Generated from scripts/layouts/sources/navigator.xml and navigatorRoomInfo.xml.\nexport const navigatorLayout = ' +
    JSON.stringify(output, null, 4) +
    ' as const;\n';
const destination = new URL(
    '../../src/features/navigator/layouts/navigatorLayout.ts',
    import.meta.url,
);

if (process.argv.includes('--check')) {
    if ((await readFile(destination, 'utf8')).replace(/\r\n/g, '\n') !== text)
        throw new Error('Navigator XML output is stale');
} else {
    await writeFile(destination, text);
}
