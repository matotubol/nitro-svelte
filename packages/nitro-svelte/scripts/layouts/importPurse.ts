import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

interface Element {
    tag: string;
    name?: string;
    style?: string;
    caption?: string;
    color?: number;
    blend?: number;
    hidden?: boolean;
    x: number;
    y: number;
    width: number;
    height: number;
    vars: {
        asset_uri?: string;
        text_color?: number;
        text_style?: string;
        etching_color?: number;
        tool_tip_caption?: string;
        max_lines?: number;
    };
    children: Element[];
}

// Pass the .nitro path explicitly when the asset server lives outside this workspace.
const bundle =
    process.argv.slice(2).find(arg => arg !== '--check') ??
    fileURLToPath(
        new URL(
            '../../../../../web/bundled/templates/habbo-toolbar-com.nitro',
            import.meta.url,
        ),
    );
const extract = Bun.spawnSync(['tar', '-xOf', bundle, 'templates.json']);
if (extract.exitCode !== 0) throw new Error(extract.stderr.toString());
const { templates }: { templates: Record<string, { elements: Element[] }> } =
    JSON.parse(extract.stdout.toString());
const [root] = templates['habbo-toolbar-com/purse_xml'].elements;
const find = (nodes: Element[], matches: (node: Element) => boolean): Element => {
    const node = nodes.find(matches);
    if (!node)
        throw new Error('Missing expected element in habbo-toolbar-com/purse_xml');
    return node;
};
const named = (parent: Element, name: string) =>
    find(parent.children, node => node.name === name);
const rect = ({ x, y, width, height }: Element) => ({ x, y, width, height });
const tint = (color: number | undefined) => {
    if (color === undefined) throw new Error('Missing purse template tint');
    return `#${(color & 0xffffff).toString(16).padStart(6, '0')}`;
};
const key = (text: string | undefined) => {
    const match = /^\$\{([^}]+)\}$/.exec(text ?? '');
    if (!match) throw new Error(`Expected a text key in purse template, got ${text}`);
    return match[1];
};
const tooltip = (node: Element) => key(node.vars.tool_tip_caption);
const label = (node: Element) => ({
    ...rect(node),
    textStyle: node.vars.text_style,
    color: node.vars.text_color,
    etchingColor: node.vars.etching_color,
    maxLines: node.vars.max_lines,
});
const icon = (region: Element) => {
    const bitmap = find(
        region.children,
        node => node.tag === 'static_bitmap' && !node.hidden,
    );
    if (!bitmap.vars.asset_uri?.startsWith('habbo-window-manager-com-'))
        throw new Error('Expected a window manager icon in purse template');
    return {
        ...rect(bitmap),
        asset: `${bitmap.vars.asset_uri.slice('habbo-window-manager-com-'.length)}.png`,
    };
};
const surface = (node: Element) => ({
    ...rect(node),
    tint: tint(node.color),
    opacity: node.blend ?? 1,
});

const balanceList = named(root, 'purse_itemlist');
const currency = (id: string) => {
    const button = named(balanceList, `${id}_count_button`);
    return {
        ...rect(button),
        tooltip: tooltip(button),
        label: label(named(button, `${id}_count`)),
        icon: icon(button),
    };
};
const tile = (name: string, labelName: string) => {
    const region = named(root, name);
    const backing = root.children[root.children.indexOf(region) - 1];
    if (backing?.tag !== 'border' || backing.style !== '2')
        throw new Error(`Missing style-2 backing for ${name}`);
    return {
        ...rect(region),
        tooltip: tooltip(region),
        backing: surface(backing),
        label: label(named(region, labelName)),
        icon: icon(region),
    };
};
const utilityList = find(
    root.children,
    node => node.tag === 'itemlist_vertical' && node.name !== 'purse_itemlist',
);
const utility = (name: string) => {
    const button = named(utilityList, name);
    return { ...rect(button), tint: tint(button.color), tooltip: tooltip(button) };
};
const helpLabel = find(
    named(utilityList, 'help_button').children,
    node => node.tag === 'label',
);
const layout = {
    // Nitro React's extension grid sits 3px from the right and lifts 5px for the purse.
    dock: { top: -5, right: 3, spacing: 2 },
    width: root.width,
    height: root.height,
    background: surface(
        find(root.children, node => node.tag === 'border' && node.style === '9'),
    ),
    divider: surface(find(root.children, node => node.tag === 'background')),
    balances: {
        ...rect(balanceList),
        diamonds: currency('diamond'),
        credits: currency('credit'),
        duckets: currency('ducket'),
    },
    club: tile('hc_join_button', 'days'),
    earnings: tile('earnings_button', 'earnings'),
    utilities: {
        ...rect(utilityList),
        help: {
            ...utility('help_button'),
            label: { ...label(helpLabel), key: key(helpLabel.caption) },
        },
        logout: {
            ...utility('logout_button'),
            icon: icon(named(utilityList, 'logout_button')),
        },
        settings: {
            ...utility('settings_button'),
            icon: icon(named(utilityList, 'settings_button')),
        },
    },
};
const output = `// Generated by scripts/layouts/importPurse.ts from habbo-toolbar-com/purse_xml.\nexport const purseLayout = ${JSON.stringify(layout, null, 4)} as const;\n\nexport const purseDockClearance = purseLayout.dock.top + purseLayout.height + purseLayout.dock.spacing;\n`;
const target = new URL(
    '../../src/features/user/purseLayout.generated.ts',
    import.meta.url,
);

if (process.argv.includes('--check')) {
    if ((await readFile(target, 'utf8')).replaceAll('\r\n', '\n') !== output)
        throw new Error('Purse layout output is stale');
} else await writeFile(target, output);
