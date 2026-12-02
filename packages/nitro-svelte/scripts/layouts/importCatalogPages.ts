import { readFile, readdir, writeFile } from 'node:fs/promises';
import { pageWidgets } from '../../src/features/catalog/layouts/catalogTemplate';
import { flashLabelStyles } from '../../src/theme/skins/flashLabelStyles';
import { checkGeneratedLayout, parseLayoutXml } from './importLayouts';

const directory = new URL('./sources/catalogPages/', import.meta.url);
const destination = new URL(
    '../../src/features/catalog/layouts/catalogTemplates.generated.ts',
    import.meta.url,
);
const widgets = new Set<string>(pageWidgets);
type Node = Record<string, unknown>;
type Offset = { x: number; y: number };

function nodes(value: unknown): Node[] {
    return (Array.isArray(value) ? value : [value]).filter(
        (entry): entry is Node =>
            typeof entry === 'object' && entry !== null && !Array.isArray(entry),
    );
}

function cssColor(value: unknown) {
    return typeof value === 'string' && /^0x[\da-f]{1,8}$/i.test(value)
        ? '#' + value.slice(2).padStart(6, '0').slice(-6)
        : undefined;
}

// Flatten page-local artwork and captions to their original coordinates. Dynamic
// lists and their prototype rows belong to their widget, never to the static page.
function parts(
    parent: unknown,
    offset: Offset,
    link?: string,
    guildPage = false,
): Node[] {
    const result: Node[] = [];
    for (const [tag, children] of Object.entries(nodes(parent)[0] ?? {})) {
        for (const child of nodes(children)) {
            const name = String(child.name ?? '');
            if (
                child.visible === 'false' ||
                name === 'newPetsWidget' ||
                (name && /itemlist|grid_list/.test(tag) && name !== 'layout_list') ||
                (!guildPage && name === 'warningWidget') ||
                ['search_container', 'trial_warning'].includes(name)
            )
                continue;
            const x = offset.x + Number(child.x ?? 0),
                y = offset.y + Number(child.y ?? 0);
            const rect = {
                x,
                y,
                width: Number(child.width),
                height: Number(child.height),
            };
            const variables = Object.fromEntries(
                nodes(nodes(child.variables)[0]?.var).map(v => [v.key, v.value]),
            );
            if (widgets.has(name)) {
                result.push({ kind: 'widget', name, ...rect });
                continue;
            }
            if (
                tag === 'input' &&
                (name === 'name_input_text' || name === 'desc_input_text')
            ) {
                const multiline = variables.multiline === 'true';
                result.push({
                    kind: 'field',
                    name,
                    control: multiline ? 'textarea' : 'input',
                    label: multiline
                        ? 'roomad.catalog_description'
                        : 'roomad.catalog_name',
                    limit: Number(variables.max_chars),
                    ...rect,
                });
            } else if (
                tag === 'dropmenu' &&
                (name === 'room_drop_menu' || name === 'categories_list')
            ) {
                result.push({
                    kind: 'field',
                    name,
                    control: 'select',
                    label:
                        name === 'room_drop_menu'
                            ? 'roomad.catalog_roomname'
                            : 'roomad.catalog_category',
                    ...rect,
                });
            } else if (tag === 'border' && child.color) {
                result.push({ kind: 'panel', color: cssColor(child.color), ...rect });
            } else if (['text', 'formatted_text', 'html', 'label'].includes(tag)) {
                const decoded = decodeURIComponent(String(child.caption ?? ''));
                const caption = /^\$\{(?!lorem)([^}]+)\}$/.exec(decoded)?.[1];
                if (caption || /^(ctlg_|trophy\.)/.test(name)) {
                    const base =
                        variables.text_style ??
                        (child.style === '0' ? 'regular' : 'u_regular');
                    if (
                        typeof base !== 'string' ||
                        !Object.hasOwn(flashLabelStyles, base)
                    )
                        throw new Error(
                            'Missing catalog font style ' +
                                String(base) +
                                ' on ' +
                                name,
                        );
                    const bold = variables.bold === 'true' || base.includes('bold');
                    const italic =
                        variables.italic === 'true' || base.includes('italic');
                    const style =
                        bold && italic
                            ? 'u_bold_italic'
                            : italic
                              ? 'u_italic'
                              : bold
                                ? 'u_bold'
                                : base;
                    result.push({
                        kind: 'text',
                        name,
                        ...(guildPage
                            ? {
                                  textField: {
                                      autoSize: variables.auto_size === 'left',
                                      wordWrap: variables.word_wrap === 'true',
                                      format: {
                                          sharpness:
                                              variables.sharpness !== undefined
                                                  ? Number(variables.sharpness)
                                                  : undefined,
                                          thickness:
                                              variables.thickness !== undefined
                                                  ? Number(variables.thickness)
                                                  : undefined,
                                          letterSpacing:
                                              variables.spacing !== undefined
                                                  ? Number(variables.spacing)
                                                  : undefined,
                                      },
                                  },
                              }
                            : {}),
                        caption,
                        style,
                        size: variables.font_size
                            ? Number(variables.font_size)
                            : style !== base && base === 'u_small'
                              ? 10
                              : undefined,
                        center:
                            variables.text_horizontal_align === 'center' || undefined,
                        color: cssColor(variables.text_color),
                        ...rect,
                    });
                }
            } else if (tag === 'button' || tag.startsWith('button_group')) {
                const caption = /^\$\{([^}]+)\}$/.exec(
                    decodeURIComponent(String(child.caption ?? '')),
                )?.[1];
                if (caption)
                    result.push({
                        kind: 'control',
                        name,
                        caption,
                        textStyle:
                            tag.startsWith('button_group') || child.style === '100'
                                ? 'il_button'
                                : 'button_shiny_regular',
                        ...rect,
                    });
            } else if (tag === 'bitmap' || tag === 'static_bitmap') {
                if (name || variables.asset_uri)
                    result.push({
                        kind: 'image',
                        name,
                        asset: variables.asset_uri,
                        link,
                        ...rect,
                    });
            }
            result.push(
                ...parts(
                    child.children,
                    { x, y },
                    tag === 'region' ? name : link,
                    guildPage,
                ),
            );
        }
    }
    return result;
}

const entries = [];
for (const file of (await readdir(directory))
    .filter(file => file.endsWith('.xml') && file !== 'guild_forum.xml')
    .sort()) {
    const layout = parseLayoutXml(await readFile(new URL(file, directory), 'utf8'));
    const root = nodes(nodes(layout.window)[0]?.container)[0];
    if (!root) throw new Error('Missing page container in ' + file);
    const template = {
        width: Number(layout.width),
        height: Number(layout.height),
        parts: parts(
            root.children,
            { x: 0, y: 0 },
            undefined,
            file.startsWith('guild_'),
        ),
    };
    entries.push('    ' + file.slice(0, -4) + ': ' + JSON.stringify(template) + ',');
}

const generated = [
    '// Generated from habbo-catalog-com catalogPages XML by importCatalogPages.ts.',
    "import type { CatalogTemplate } from './catalogTemplate';",
    "import type { CatalogPageTemplate } from './catalogPageLayouts';",
    "type XmlPage = Exclude<CatalogPageTemplate, 'default_3x3' | 'default_3x3_color_grouping' | 'sold_ltd_items' | 'spaces_new' | 'recent_purchases' | 'guild_forum'>;",
    'export const catalogTemplates = {',
    ...entries,
    '} satisfies Record<XmlPage, CatalogTemplate>;',
    '',
].join('\n');
if (process.argv.includes('--check'))
    checkGeneratedLayout(await readFile(destination, 'utf8'), generated);
else await writeFile(destination, generated);
