import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

const layoutName = 'layout_default_ubuntu';
// The checked-in source is the complete original export:
// 1599_layout_default_xml$d7268fb60e7cf7d878784ebc0ee20bfd-2089195036.xml
const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const outputPath = resolve(
    scriptDirectory,
    '../../src/features/catalog/layouts/catalogDefaultLayout.ts',
);
type XmlNode = Record<string, unknown>;
interface Rectangle {
    x: number;
    y: number;
    width: number;
    height: number;
}

function record(value: unknown, label: string): XmlNode {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(`Expected one ${label}`);
    }
    return value as XmlNode;
}

export function parseLayoutXml(xml: string): XmlNode {
    if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml)) {
        throw new Error('DOCTYPE and entity declarations are forbidden');
    }
    const validation = XMLValidator.validate(xml);
    if (validation !== true) throw new Error(`Malformed XML: ${validation.err.msg}`);
    const document = new XMLParser({
        ignoreAttributes: false,
        attributeNamePrefix: '',
        parseAttributeValue: false,
        processEntities: false,
    }).parse(xml) as unknown;
    return record(record(document, 'document').layout, 'layout');
}

function numberAttribute(node: XmlNode, key: string, label: string): number {
    const raw = node[key];
    if (typeof raw !== 'string' || !/^-?\d+(?:\.\d+)?$/.test(raw)) {
        throw new Error(`Invalid ${label}.${key}`);
    }
    const value = Number(raw);
    if (
        !Number.isFinite(value) ||
        ((key === 'width' || key === 'height') && value <= 0)
    ) {
        throw new Error(`Invalid ${label}.${key}`);
    }
    return value;
}

export function rectangle(node: XmlNode, label: string): Rectangle {
    return {
        x: numberAttribute(node, 'x', label),
        y: numberAttribute(node, 'y', label),
        width: numberAttribute(node, 'width', label),
        height: numberAttribute(node, 'height', label),
    };
}

export function generateCatalogLayout(xml: string): string {
    const layout = parseLayoutXml(xml);
    if (layout.name !== layoutName) throw new Error(`Expected layout ${layoutName}`);
    const width = numberAttribute(layout, 'width', layoutName);
    const height = numberAttribute(layout, 'height', layoutName);
    const root = record(record(layout.window, 'window').container, 'root container');
    const rootRect = rectangle(root, 'root container');
    if (
        rootRect.x !== 0 ||
        rootRect.y !== 0 ||
        rootRect.width !== width ||
        rootRect.height !== height
    ) {
        throw new Error('Root container must match layout dimensions');
    }
    const children = record(root.children, 'root children');
    const named = new Map<string, XmlNode>();
    for (const value of Object.values(children)) {
        for (const child of Array.isArray(value) ? value : [value]) {
            if (!child || typeof child !== 'object') continue;
            const node = record(child, 'child');
            if (typeof node.name !== 'string') continue;
            if (named.has(node.name))
                throw new Error(`Duplicate child name: ${node.name}`);
            rectangle(node, node.name);
            named.set(node.name, node);
        }
    }
    const region = (name: string): Rectangle => {
        const node = named.get(name);
        if (!node) throw new Error(`Missing required slot: ${name}`);
        const rect = rectangle(node, name);
        if (
            rect.x < 0 ||
            rect.y < 0 ||
            rect.x + rect.width > width ||
            rect.y + rect.height > height
        )
            throw new Error(`Slot outside layout: ${name}`);
        return rect;
    };
    const preview = region('productViewWidget');
    const offers = region('itemGridWidget');
    const purchaseParts = ['spinnerWidget', 'totalPriceWidget', 'purchaseWidget'].map(
        region,
    );
    const x = Math.min(...purchaseParts.map(part => part.x));
    const y = Math.min(...purchaseParts.map(part => part.y));
    const purchase = {
        x,
        y,
        width: Math.max(...purchaseParts.map(part => part.x + part.width)) - x,
        height: Math.max(...purchaseParts.map(part => part.y + part.height)) - y,
    };
    const lines = (name: string, rect: Rectangle, vertical: string): string =>
        `        ${name}: {\n            x: ${rect.x},\n            y: ${rect.y},\n            width: ${rect.width},\n            height: ${rect.height},\n            horizontal: 'stretch',\n            vertical: '${vertical}',\n        },`;
    return `// Generated from catalogDefault.xml (layout ${layoutName}).\n// Run bun run layouts:import to regenerate; do not edit by hand.\nimport type { LayoutDefinition } from '#base/ui/layout/layout';\n\nexport const catalogDefaultLayout = {\n    width: ${width},\n    height: ${height},\n    regions: {\n${lines('preview', preview, 'start')}\n${lines('offers', offers, 'stretch')}\n${lines('purchase', purchase, 'end')}\n    },\n} satisfies LayoutDefinition<'preview' | 'offers' | 'purchase'>;\n`;
}

export async function findExportLayout(sourceDirectory: string): Promise<string> {
    const entries = await readdir(sourceDirectory, { withFileTypes: true });
    if (entries.some(entry => entry.isDirectory() && entry.name === 'binaryData')) {
        return findExportLayout(join(sourceDirectory, 'binaryData'));
    }
    const candidates: string[] = [];
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
        if (
            !entry.isFile() ||
            !['.xml', '.bin'].includes(extname(entry.name).toLowerCase())
        )
            continue;
        const xml = await readFile(join(sourceDirectory, entry.name), 'utf8');
        // Export folders also contain binary blobs and unrelated XML dialects.
        // Select by the layout declaration, then fully validate every candidate.
        if (
            !new RegExp(`<layout\\b[^>]*\\bname\\s*=\\s*["']${layoutName}["']`).test(
                xml,
            )
        )
            continue;
        parseLayoutXml(xml);
        candidates.push(xml);
    }
    if (candidates.length !== 1)
        throw new Error(
            `Expected one ${layoutName} source, found ${candidates.length}`,
        );
    return candidates[0]!;
}

export function checkGeneratedLayout(current: string, generated: string): void {
    if (current.replace(/\r\n/g, '\n') !== generated.replace(/\r\n/g, '\n')) {
        throw new Error('Generated catalog layout is stale; run layouts:import');
    }
}

async function main(): Promise<void> {
    const args = process.argv.slice(2);
    let check = false;
    let source: string | undefined;
    for (let index = 0; index < args.length; index++) {
        if (args[index] === '--check') check = true;
        else if (
            args[index] === '--source' &&
            args[index + 1] &&
            !args[index + 1]!.startsWith('--')
        )
            source = args[++index];
        else throw new Error(`Unknown or incomplete argument: ${args[index]}`);
    }
    const xml = source
        ? await findExportLayout(resolve(source))
        : await readFile(join(scriptDirectory, 'sources/catalogDefault.xml'), 'utf8');
    const generated = generateCatalogLayout(xml);
    if (check) {
        checkGeneratedLayout(await readFile(outputPath, 'utf8'), generated);
        console.log('Catalog layout is current.');
    } else {
        await mkdir(dirname(outputPath), { recursive: true });
        await writeFile(outputPath, generated);
        console.log('Generated catalogDefaultLayout.ts.');
    }
}

if (import.meta.main) {
    main().catch((error: unknown) => {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    });
}
