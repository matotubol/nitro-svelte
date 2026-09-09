import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
interface XmlElement {
    name?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    height_min?: number;
    children?: Record<string, XmlElement | XmlElement[]>;
    variables?: { var: { key: string; value: number }[] };
}

const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    parseAttributeValue: true,
});
const {
    layout: source,
}: { layout: { width: number; height: number; window: { frame: XmlElement } } } =
    parser.parse(
        await readFile(new URL('./sources/inventory.xml', import.meta.url), 'utf8'),
    );
const children = (node: XmlElement): XmlElement[] =>
    Object.values(node.children ?? {}).flat();
const child = (node: XmlElement, name: string): XmlElement => {
    const matches = children(node).filter(element => element.name === name);
    if (matches.length !== 1) throw new Error(`Expected one inventory region: ${name}`);
    return matches[0];
};
const frame = source.window.frame;
const top = child(frame, 'top_content');
const content = child(top, 'contentArea');
const furni = child(content, 'furni');
const rect = ({ x, y, width, height }: XmlElement) => {
    if (![x, y, width, height].every(Number.isFinite) || width < 0 || height < 0)
        throw new Error('Invalid inventory region geometry');
    return { x, y, width, height };
};
function collectRegions(root: XmlElement): Record<string, ReturnType<typeof rect>> {
    const regions: Record<string, ReturnType<typeof rect>> = {};
    function visit(node: XmlElement): void {
        if (node.name) {
            if (regions[node.name])
                throw new Error(`Duplicate inventory region: ${node.name}`);
            regions[node.name] = rect(node);
        }
        children(node).forEach(visit);
    }
    visit(root);
    return regions;
}
const regions = collectRegions(furni);
regions.contentArea = rect(content);
const output = {
    width: source.width,
    height: source.height,
    minimumHeight: frame.height_min ?? source.height,
    margins: Object.fromEntries(
        (frame.variables?.var ?? [])
            .filter(v => v.key.startsWith('margin_'))
            .map(v => [v.key.slice(7), v.value]),
    ),
    regions,
};
const text =
    '// Generated from scripts/layouts/sources/inventory.xml (furniture branch).\nexport const inventoryLayout = ' +
    JSON.stringify(output, null, 4) +
    ' as const;\n';
const dest = new URL(
    '../../src/features/inventory/layouts/inventoryLayout.ts',
    import.meta.url,
);
await mkdir(new URL('../../src/features/inventory/layouts/', import.meta.url), {
    recursive: true,
});
if (process.argv.includes('--check')) {
    if ((await readFile(dest, 'utf8')).replace(/\r\n/g, '\n') !== text)
        throw new Error('Inventory XML output is stale');
} else await writeFile(dest, text);

// Badge geometry comes from the same frame; duplicate names belong to separate branches.
const badges = child(content, 'badges');
const badgeText =
    '// Generated from scripts/layouts/sources/inventory.xml (badges branch).\nexport const inventoryBadgesLayout = ' +
    JSON.stringify(
        { width: badges.width, height: badges.height, regions: collectRegions(badges) },
        null,
        4,
    ) +
    ' as const;\n';
const badgeDest = new URL(
    '../../src/features/inventory/layouts/inventoryBadgesLayout.ts',
    import.meta.url,
);
if (process.argv.includes('--check')) {
    if ((await readFile(badgeDest, 'utf8')).replace(/\r\n/g, '\n') !== badgeText)
        throw new Error('Inventory badges XML output is stale');
} else await writeFile(badgeDest, badgeText);
