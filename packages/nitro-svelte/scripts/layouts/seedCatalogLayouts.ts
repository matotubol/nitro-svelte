import type { SQL } from 'bun';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { layoutTestTabName, openCatalogDatabase } from './catalogDatabase';

// Run explicitly against a development hotel: catalog:seed-layouts <nitro-react directory> <minimum rank>.
const [, , reactDirectory, rankArgument] = process.argv;
const rank = Number(rankArgument);
if (!reactDirectory || !Number.isSafeInteger(rank) || rank <= 0) {
    throw new Error(
        'Usage: bun run catalog:seed-layouts <nitro-react directory> <minimum rank>',
    );
}

const pageModule = (file: string) =>
    pathToFileURL(resolve(reactDirectory, 'src/context/catalog/page', file)).href;
const reference: {
    CATALOG_LAYOUT_WIDGETS: Record<string, readonly string[]>;
    CATALOG_LAYOUT_ALIASES: Record<string, string>;
    resolveCatalogLayout: (code: string) => string | undefined;
} = await import(pageModule('CatalogLayouts.ts'));
const localization: { getTextElementName: (index: number, code: string) => string } =
    await import(pageModule('PageLocalization.ts'));
const codes = [
    ...Object.keys(reference.CATALOG_LAYOUT_WIDGETS),
    ...Object.keys(reference.CATALOG_LAYOUT_ALIASES),
].sort();
if (
    !codes.length ||
    new Set(codes).size !== codes.length ||
    codes.some(
        code =>
            !/^[a-z0-9_]+$/.test(code) ||
            (layoutTestTabName + '_' + code).length > 50 ||
            !reference.resolveCatalogLayout(code),
    )
) {
    throw new Error('Invalid or duplicate layout codes in the Nitro React registry.');
}

type SourcePage = {
    id: number;
    layout: string;
    icon: number;
    image_data: string | null;
    text_data: string | null;
};
type Sample = {
    id: number;
    layout: string;
    kind: string;
    furniture: string;
    products: number;
    units: number;
};
const sourceAliases: Readonly<Record<string, string>> = {
    guild_custom_furni: 'guild_furni',
    guild_frontpage: 'guilds',
};
function sourceCodes(code: string): string[] {
    return [code, sourceAliases[code], reference.resolveCatalogLayout(code)].filter(
        (value): value is string => typeof value === 'string',
    );
}

function strings(json: string | null): string[] {
    if (!json) return [];
    const entries: unknown = JSON.parse(json);
    if (
        !Array.isArray(entries) ||
        !entries.every((entry): entry is string => typeof entry === 'string')
    )
        throw new Error('Invalid catalog page localization');
    return entries;
}

function captions(code: string, original: string[]) {
    const result: string[] = [];
    for (let i = 0; ; i++) {
        const field: string = localization.getTextElementName(i, code);
        if (!field) return result;
        result.push(
            original[i]?.trim() ||
                (field === 'catalog.header.description'
                    ? 'Nitro React layout preview: ' + code
                    : code + ' / ' + field),
        );
    }
}

function sampleOffers(code: string, samples: readonly Sample[]): Sample[] {
    const same = samples.filter(
        sample => sample.layout === (sourceAliases[code] ?? code),
    );
    switch (code) {
        case 'spaces_new':
            return ['floor', 'wallpaper', 'landscape'].flatMap(type =>
                same.filter(sample => sample.furniture === type).slice(0, 3),
            );
        case 'default_3x3_color_grouping': {
            const families = new Map<string, Sample[]>();
            for (const sample of same) {
                const [name, index] = sample.furniture.split('*');
                if (!index) continue;
                const group = families.get(name) ?? [];
                group.push(sample);
                families.set(name, group);
            }
            return [...families.values()]
                .filter(group => group.length > 1)
                .slice(0, 3)
                .flatMap(group => group.slice(0, 4));
        }
        case 'default_3x3':
        case 'default_3x3_extrainfo':
            return ['Floor', 'Wall', 'Badge'].flatMap(kind =>
                samples
                    .filter(
                        sample =>
                            sample.layout === 'default_3x3' && sample.kind === kind,
                    )
                    .slice(0, 2),
            );
        case 'single_bundle': {
            const sample =
                samples.find(s => s.products > 1) ??
                samples.find(s => s.units > 1) ??
                samples.find(s => s.layout === 'default_3x3' && s.kind === 'Floor');
            return sample ? [sample] : [];
        }
        case 'bots':
            return samples.filter(s => s.kind === 'Robot').slice(0, 3);
        case 'pixeleffects':
            return samples.filter(s => s.kind === 'Effect').slice(0, 3);
        case 'sold_ltd_items':
            // Exercise the archived grid with ordinary furniture, without copying an LTD entitlement.
            return samples
                .filter(s => s.layout === 'default_3x3' && s.kind === 'Floor')
                .slice(0, 3);
        case 'badge_display':
            return same;
        case 'pets':
        case 'petcustomization':
        case 'soundmachine':
        case 'trophies':
        case 'recolorable_furniture':
        case 'guild_custom_furni':
        case 'guild_forum':
            return same.slice(0, 6);
        default:
            return [];
    }
}

async function copyOffer(tx: SQL, sampleId: number, pageId: number, order: number) {
    await tx`INSERT INTO catalog_offers
        (page_id, localization_id, cost_credits, cost_currency, currency_type_id, can_gift, can_bundle, club_level, visible, sort_order)
        SELECT ${pageId}, localization_id, cost_credits, cost_currency, currency_type_id, can_gift, can_bundle, club_level, visible, ${order}
        FROM catalog_offers WHERE id = ${sampleId}`;
    const [{ id }] = await tx<{ id: number }[]>`SELECT LAST_INSERT_ID() AS id`;
    await tx`INSERT INTO catalog_products (offer_id, product_type, definition_id, asset_id, badge_code, extra_param, quantity)
        SELECT ${id}, product_type, definition_id, asset_id, badge_code, extra_param, quantity
        FROM catalog_products WHERE offer_id = ${sampleId} ORDER BY id`;
}

const sql = openCatalogDatabase();
try {
    const summary = await sql.begin(async tx => {
        // Serialize repeat/concurrent seeds before checking names. Turbo requires one root
        // and globally unique page names, but MySQL has no unique index on the name.
        const roots = await tx<
            { id: number }[]
        >`SELECT id FROM catalog_pages WHERE parent_id IS NULL FOR UPDATE`;
        if (roots.length !== 1)
            throw new Error('The catalog must have exactly one root.');
        const root = roots[0].id;
        if (!(await tx`SELECT id FROM ranks WHERE id = ${rank}`).length)
            throw new Error('Unknown minimum rank ' + rank);

        const existing = await tx<
            {
                id: number;
                parent_id: number;
                name: string;
                layout: string;
                min_rank: number;
                has_content: number;
                visible: number;
            }[]
        >`
            SELECT id,parent_id,name,layout,min_rank,has_content,visible FROM catalog_pages
            WHERE LEFT(name,CHAR_LENGTH(${layoutTestTabName})) = ${layoutTestTabName}`;
        const known = new Map(existing.map(page => [page.name, page]));
        if (known.size !== existing.length)
            throw new Error('Duplicate gallery navigation names.');
        const tab = known.get(layoutTestTabName);
        if (
            tab &&
            (tab.parent_id !== root ||
                tab.has_content ||
                !tab.visible ||
                tab.min_rank !== rank)
        )
            throw new Error(
                'The existing Layouts tab has different parent, visibility or rank settings.',
            );

        let tabId = tab?.id;
        if (!tabId) {
            await tx`INSERT INTO catalog_pages (parent_id,name,localization,layout,icon,sort_order,visible,has_content,min_rank)
                VALUES (${root},${layoutTestTabName},'Layouts','',1,2147483646,1,0,${rank})`;
            const [inserted] = await tx<
                { id: number }[]
            >`SELECT LAST_INSERT_ID() AS id`;
            tabId = inserted.id;
        }

        const missing = codes.filter(code => {
            const page = known.get(layoutTestTabName + '_' + code);
            if (!page) return true;
            if (
                page.parent_id !== tabId ||
                page.layout !== code ||
                !page.has_content ||
                !page.visible ||
                page.min_rank !== rank
            )
                throw new Error(
                    'A gallery page name already has a different definition: ' +
                        page.name,
                );
            return false;
        });
        const occupied = new Set(
            (
                await tx<{ pageId: number }[]>`
            SELECT DISTINCT o.page_id AS pageId FROM catalog_offers o JOIN catalog_pages p ON p.id=o.page_id
            WHERE p.parent_id=${tabId}`
            ).map(row => row.pageId),
        );

        // Only sample pages a user of this rank can reach. Skip the test branch itself
        // so a later run cannot source its own example rows.
        const sources = await tx<SourcePage[]>`
            WITH RECURSIVE source_tree(id) AS (
                SELECT id FROM catalog_pages WHERE id = ${root} AND min_rank <= ${rank}
                UNION ALL SELECT p.id FROM catalog_pages p JOIN source_tree a ON p.parent_id=a.id
                WHERE p.visible AND p.min_rank <= ${rank} AND p.id <> ${tabId}
            )
            SELECT p.id,p.layout,p.icon,p.image_data,p.text_data FROM catalog_pages p
            JOIN source_tree a ON p.id=a.id WHERE p.has_content ORDER BY p.sort_order,p.id`;
        if (!sources.length) throw new Error('No accessible source catalog pages.');
        const samples = await tx<Sample[]>`
            WITH offers AS (
                SELECT o.id,p.layout,MIN(d.product_type) AS kind,COALESCE(MIN(f.name),'') AS furniture,
                    COUNT(*) AS products,SUM(d.quantity) AS units
                FROM catalog_offers o JOIN catalog_pages p ON p.id=o.page_id
                JOIN catalog_products d ON d.offer_id=o.id LEFT JOIN furniture_definitions f ON f.id=d.definition_id
                LEFT JOIN ltd_series ltd ON ltd.catalog_product_id=d.id
                WHERE o.visible AND p.id IN ${tx(sources.map(p => p.id))}
                GROUP BY o.id,p.layout HAVING COUNT(ltd.id)=0
            ), ranked AS (
                SELECT offers.*,ROW_NUMBER() OVER (
                    PARTITION BY layout,kind,(products > 1),(units > 1),
                        CASE WHEN layout='spaces_new' THEN furniture
                        WHEN layout='default_3x3_color_grouping' THEN SUBSTRING_INDEX(furniture,'*',1)
                        ELSE '' END
                    ORDER BY id
                ) AS sequence_number FROM offers
            ) SELECT id,layout,kind,furniture,products,units FROM ranked
              WHERE sequence_number <= 6 OR layout='badge_display' ORDER BY id`;

        let offersAdded = 0;
        const pageIds = new Map(
            codes.map(code => [code, known.get(layoutTestTabName + '_' + code)?.id]),
        );
        for (const code of missing) {
            const source = sourceCodes(code)
                .map(layout => sources.find(p => p.layout === layout))
                .find(p => p !== undefined);
            const images = strings(source?.image_data ?? null);
            const texts = captions(code, strings(source?.text_data ?? null));
            await tx`INSERT INTO catalog_pages (parent_id,name,localization,layout,icon,image_data,text_data,sort_order,visible,has_content,min_rank)
                VALUES (${tabId},${layoutTestTabName + '_' + code},${code},${code},${source?.icon ?? 1},
                        ${JSON.stringify(images)},${JSON.stringify(texts)},${codes.indexOf(code)},1,1,${rank})`;
            const [{ id: pageId }] = await tx<
                { id: number }[]
            >`SELECT LAST_INSERT_ID() AS id`;
            pageIds.set(code, pageId);
        }
        for (const code of codes) {
            const pageId = pageIds.get(code);
            if (!pageId || occupied.has(pageId)) continue;
            for (const [order, sample] of sampleOffers(code, samples).entries()) {
                await copyOffer(tx, sample.id, pageId, order);
                offersAdded++;
            }
        }
        return { tabId, pagesAdded: missing.length, offersAdded };
    });
    console.log(
        'Layouts tab',
        summary.tabId,
        '| React layout codes:',
        codes.length,
        '| Added pages:',
        summary.pagesAdded,
        '| Added offers:',
        summary.offersAdded,
        '| Minimum rank:',
        rank,
    );
} finally {
    await sql.close();
}
