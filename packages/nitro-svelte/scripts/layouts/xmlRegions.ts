import { readFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';

const xml = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    preserveOrder: true,
});
type Node = Record<string, unknown>;
const record = (value: unknown): value is Node =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const nodes = (value: unknown): Node[] =>
    Array.isArray(value) ? value.filter(record) : [];
const children = (node: Node, tag: string) => nodes(node[tag]);
const attributes = (node: Node) => (record(node[':@']) ? node[':@'] : {});
const tagOf = (node: Node) => Object.keys(node).find(key => key !== ':@') ?? '';
const numeric = (value: unknown) => Number(value ?? 0);
const frame = (attrs: Node) => ({
    x: numeric(attrs.x),
    y: numeric(attrs.y),
    width: numeric(attrs.width),
    height: numeric(attrs.height),
});

const rgb = (value: unknown) => numeric(value) & 0xffffff;
const tint = (value: unknown) => '#' + rgb(value).toString(16).padStart(6, '0');
const bool = (value: unknown) => value === 'true';

function elementProperties(node: Node, tag: string, presentation: boolean) {
    const a = attributes(node);
    const list = children(node, tag).find(child => 'variables' in child);
    const vars = new Map<string, unknown>();
    for (const variable of list ? children(list, 'variables') : []) {
        const { key, value } = attributes(variable);
        if (typeof key !== 'string') continue;
        const nested =
            presentation && children(variable, 'var').find(n => 'value' in n);
        const map = nested && children(nested, 'value').find(n => 'Map' in n);
        if (map) {
            const entries = children(map, 'Map')
                .map(entry => attributes(entry))
                .filter(entry => typeof entry.key === 'string');
            vars.set(
                key,
                Object.fromEntries(entries.map(entry => [entry.key, entry.value])),
            );
        } else vars.set(key, value);
    }
    const text: Record<string, string | number | boolean> = {};
    if (
        [
            ...(presentation ? ['formatted_text', 'link'] : []),
            'input',
            'text',
            'html',
            'label',
            'button',
            'button_thick',
            'tab_button',
        ].includes(tag)
    ) {
        for (const [key, name] of Object.entries({
            text_style: 'textStyle',
            font_face: 'face',
            auto_size: 'autoSize',
            antialias_type: 'antiAliasType',
            text_align: 'align',
        })) {
            const val = vars.get(key);
            if (typeof val === 'string') text[name] = val;
        }
        for (const [key, name] of Object.entries({
            font_size: 'size',
            spacing: 'spacing',
            leading: 'leading',
            sharpness: 'sharpness',
            thickness: 'thickness',
            max_chars: 'maxChars',
        })) {
            if (vars.has(key)) text[name] = numeric(vars.get(key));
        }
        for (const [key, name] of Object.entries({
            bold: 'bold',
            italic: 'italic',
            underline: 'underline',
            kerning: 'kerning',
            multiline: 'multiline',
            word_wrap: 'wrap',
            border: 'border',
        })) {
            if (vars.has(key)) text[name] = bool(vars.get(key));
        }
        if (vars.has('text_color')) text.color = rgb(vars.get('text_color'));
    }
    return {
        ...(presentation && vars.size ? { variables: Object.fromEntries(vars) } : {}),
        ...(presentation && a.visible !== undefined
            ? { visible: bool(a.visible) }
            : {}),
        ...(presentation && a.style !== undefined ? { style: numeric(a.style) } : {}),
        ...(a.color !== undefined ? { color: tint(a.color) } : {}),
        ...(presentation && String(a.color ?? '').length > 10
            ? { opacity: ((numeric(a.color) >>> 24) & 255) / 255 }
            : {}),
        ...(a.id !== undefined ? { id: numeric(a.id) } : {}),
        ...(a.params !== undefined ? { params: numeric(a.params) } : {}),
        ...(a.blend !== undefined ? { blend: numeric(a.blend) } : {}),
        ...(a.background !== undefined ? { background: bool(a.background) } : {}),
        ...(Object.keys(text).length ? { text } : {}),
    };
}

type Region = ReturnType<typeof frame> &
    ReturnType<typeof elementProperties> & {
        absoluteX: number;
        absoluteY: number;
        tag: string;
        style: number;
        caption?: string;
        tags?: string;
    };

export async function readIconAtlas(url: URL, styles: readonly number[]) {
    const document: unknown = xml.parse(await readFile(url, 'utf8'));
    const skin = nodes(document).find(node => 'skin' in node);
    const templates = skin && children(skin, 'skin').find(node => 'templates' in node);
    if (!templates) throw new Error('Missing skin templates in ' + url.pathname);
    return Object.fromEntries(
        styles.map(style => {
            const template = children(templates, 'templates').find(
                node => attributes(node).name === 'icon_' + style,
            );
            let current = template;
            for (const tag of ['entities', 'entity', 'region', 'Rectangle'])
                current =
                    current &&
                    children(current, tagOf(current)).find(node => tag in node);
            if (!current) throw new Error('Missing icon sprite ' + style);
            return [style, frame(attributes(current))];
        }),
    );
}

export async function readXmlLayout(
    url: URL,
    presentation = false,
    options: { tags?: boolean; windowChildren?: boolean } = {},
) {
    const document: unknown = xml.parse(await readFile(url, 'utf8'));
    const layout = nodes(document).find(node => 'layout' in node);
    const window = layout && children(layout, 'layout').find(node => 'window' in node);
    const root =
        window &&
        (options.windowChildren && layout
            ? {
                  container: [{ children: children(window, 'window') }],
                  ':@': attributes(layout),
              }
            : children(window, 'window')[0]);
    if (!root) throw new Error('Missing layout window in ' + url.pathname);
    const regions: Record<string, Region> = {};
    function visit(parent: Node, path: string, x: number, y: number) {
        const elements = children(parent, tagOf(parent));
        const list = elements.find(node => 'children' in node);
        if (!list) return;
        for (const [index, child] of children(list, 'children').entries()) {
            const tag = tagOf(child);
            const a = attributes(child);
            const name =
                typeof a.name === 'string' && a.name ? a.name : tag + (index + 1);
            let key = path + name;
            if (Object.hasOwn(regions, key)) key += '_' + (index + 1);
            const box = frame(a);
            const absoluteX = x + box.x,
                absoluteY = y + box.y;
            const rawCaption =
                typeof a.caption === 'string'
                    ? decodeURIComponent(a.caption)
                    : undefined;
            regions[key] = {
                ...box,
                absoluteX,
                absoluteY,
                tag,
                style: numeric(a.style),
                ...elementProperties(child, tag, presentation),
                ...(options.tags && typeof a.tags === 'string'
                    ? { tags: decodeURIComponent(a.tags) }
                    : {}),
                ...(rawCaption
                    ? { caption: rawCaption.replace(/^\$\{(.+)\}$/, '$1') }
                    : {}),
            };
            visit(child, key + '/', absoluteX, absoluteY);
        }
    }
    visit(root, '', 0, 0);
    const rootBox = frame(attributes(root));
    return {
        width: rootBox.width,
        height: rootBox.height,
        ...elementProperties(root, tagOf(root), presentation),
        regions,
    };
}
