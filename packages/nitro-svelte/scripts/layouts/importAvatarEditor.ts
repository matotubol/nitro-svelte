import { readFile, writeFile } from 'node:fs/promises';
import { XMLParser, XMLValidator } from 'fast-xml-parser';

export function generateAvatarEditor(
    xml: string,
    wardrobeXml: string,
    frameXml: string,
    outfitXml: string,
    effectXml: string,
): string {
    const parse = (source: string) => {
        if (
            /<!\s*(DOCTYPE|ENTITY)\b/i.test(source) ||
            XMLValidator.validate(source) !== true
        )
            throw new Error('Invalid avatar editor XML');
        return new XMLParser({
            ignoreAttributes: false,
            attributeNamePrefix: '',
            parseAttributeValue: true,
        }).parse(source);
    };
    const source = parse(xml);
    const wardrobe = parse(wardrobeXml);
    const outfit = parse(outfitXml).layout;
    const effect = parse(effectXml).layout;
    const frame = parse(frameXml).layout.window.frame;
    const frameContent = frame.children.container;
    if (
        source.layout.name !== 'avatarEditorContent' ||
        wardrobe.layout.name !== 'avatareditor_wardrobe'
    )
        throw new Error('Unexpected avatar editor layouts');
    const names: Record<string, string> = {
        avatarNameEditor: 'heading',
        wardrobeButtonContainer: 'wardrobeButton',
        mainTabs: 'tabs',
        generic_content: 'categories',
        thumbs: 'parts',
        palette0: 'palette0',
        palette1: 'palette1',
        avatarWidget: 'preview',
        rotate_avatar: 'rotate',
        save: 'save',
        sideContainer: 'wardrobe',
    };
    const regions: Record<
        string,
        { x: number; y: number; width: number; height: number }
    > = {};
    const nodes: Record<string, any> = {};
    const tabs: any[] = [];
    const visit = (node: any, x = 0, y = 0) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
            for (const entry of node) visit(entry, x, y);
            return;
        }
        const left = x + (node.x ?? 0);
        const top = y + (node.y ?? 0);
        if (node.name && node.width !== undefined)
            nodes[node.name] = { ...node, x: left, y: top };
        if (node.tab_container_button)
            tabs.push(
                ...(Array.isArray(node.tab_container_button)
                    ? node.tab_container_button
                    : [node.tab_container_button]),
            );
        const name = names[node.name];
        if (name)
            regions[name] = { x: left, y: top, width: node.width, height: node.height };
        for (const [key, value] of Object.entries(node))
            if (key !== 'variables' && typeof value === 'object')
                visit(value, left, top);
    };
    visit(source.layout.window);
    for (const name of Object.values(names))
        if (!regions[name]) throw new Error(`Missing editor region ${name}`);
    regions.tabs.height = tabs[0].height;
    regions.wardrobe.width = wardrobe.layout.width;
    const geometry = (node: any) => ({
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
    });
    const assets = (node: any): string[] => {
        if (!node || typeof node !== 'object') return [];
        if (Array.isArray(node)) return node.flatMap(assets);
        return [
            ...(node.key === 'asset_uri' ? [node.value] : []),
            ...Object.values(node).flatMap(assets),
        ];
    };
    visit(wardrobe.layout.window);
    const slot = nodes.slot_template;
    const column = nodes.slots_column_template;
    const spacing = column.variables.var.value;
    const local = (node: any) => ({
        ...geometry(node),
        x: node.x - slot.x,
        y: node.y - slot.y,
    });
    const data = {
        outfit: { width: outfit.width, height: outfit.height },
        effect: { width: effect.width, height: effect.height },
        frame: {
            top: frameContent.y,
            bottom: frame.height - frameContent.y - frameContent.height,
        },
        headingColor:
            '#' +
            (Number(nodes.name_background.color) & 0xffffff)
                .toString(16)
                .padStart(6, '0'),
        previewScale: nodes.avatarWidget.variables.var.find(
            (entry: any) => entry.key === 'room_previewer:zoom',
        ).value,
        wardrobe: {
            width: wardrobe.layout.width,
            height: wardrobe.layout.height,
            slot: geometry(slot),
            save: local(nodes.set_button),
            wear: local(nodes.get_button),
            preview: local(nodes.get_figure),
            image: local(nodes.image),
            columns: geometry(nodes.slots_columns_list),
            column: geometry(column),
            spacing,
            rows: Math.floor((column.height + spacing) / (slot.height + spacing)),
        },
        tabs: tabs.map(tab => ({
            id: tab.name,
            width: tab.width,
            height: tab.height,
            asset: assets(tab)[0],
            iconFrame: geometry(tab.children.static_bitmap),
        })),
        thumbnail: geometry(nodes.thumb_template),
        colorCell: geometry(nodes.palette_template),
        color: geometry(nodes.color),
        subcategories: Object.fromEntries(
            ['generic', 'head', 'torso', 'legs', 'misc'].map(category => {
                const container = nodes[category + '_content'];
                const children = container.children.region;
                return [
                    category,
                    {
                        ...geometry(container),
                        items: (Array.isArray(children) ? children : [children]).map(
                            (child: any) => ({
                                name: child.name,
                                ...geometry(child),
                                asset: assets(child)[0],
                            }),
                        ),
                    },
                ];
            }),
        ),
        outfits: geometry(nodes.nfts),
        collectibleInfo: geometry(nodes.collectible_avatar_info),
        effectsHeading: geometry(nodes.effects_content),
        effectsIcon: geometry(nodes.effects_content.children.static_bitmap),
        effectsTitle: geometry(nodes.effects_content.children.text),
        headingText: geometry(nodes.avatar_name),
        effectName: geometry(nodes.effect_name),
        effectTime: geometry(nodes.effect_time_left),
        saveToActivate: geometry(nodes.save_to_activate),
        effectsShop: geometry(nodes.get_more_button),
        editor: geometry(nodes.avatarEditor),

        width: source.layout.width,
        height: source.layout.height,
        wardrobeWidth: wardrobe.layout.width,
        regions,
    };
    return (
        '// Generated by scripts/layouts/importAvatarEditor.ts from avatarEditorContent.xml and avatarEditorWardrobe.xml.\nexport const avatarEditorLayout = ' +
        JSON.stringify(data, null, 4) +
        ' as const;\n'
    );
}
if (import.meta.main) {
    const output = generateAvatarEditor(
        await readFile(
            new URL('./sources/avatarEditorContent.xml', import.meta.url),
            'utf8',
        ),
        await readFile(
            new URL('./sources/avatarEditorWardrobe.xml', import.meta.url),
            'utf8',
        ),
        await readFile(
            new URL('./sources/avatarEditorFrame.xml', import.meta.url),
            'utf8',
        ),
        await readFile(
            new URL('./sources/avatarEditorOutfit.xml', import.meta.url),
            'utf8',
        ),
        await readFile(
            new URL('./sources/avatarEditorEffect.xml', import.meta.url),
            'utf8',
        ),
    );
    const target = new URL(
        '../../src/features/avatarEditor/avatarEditorLayout.generated.ts',
        import.meta.url,
    );
    if (process.argv.includes('--check')) {
        if ((await readFile(target, 'utf8')).replace(/\r\n/g, '\n') !== output)
            throw new Error('Avatar editor layout is stale');
    } else await writeFile(target, output);
}
