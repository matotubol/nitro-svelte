import { layoutTestTabName, openCatalogDatabase } from './catalogDatabase';

// Legacy item type 'r' has a zero furniture sprite. Its item ID identifies the bot
// template, and its figure is the Robot product's wire extraParam.
const source = process.argv[2];
if (!source || !/^[a-zA-Z0-9_]+$/.test(source))
    throw new Error('Usage: bun run catalog:import-bots <legacy MySQL database>');

interface SourceBot {
    pageId: number;
    assetId: number;
    code: string;
    data: string;
    credits: number;
    points: number;
    quantity: number;
    sortOrder: number;
    clubLevel: number;
    canGift: number;
    limited: number;
}

const sql = openCatalogDatabase();
try {
    const result = await sql.begin(async tx => {
        // Use the same serialization point as the layout-gallery seed.
        const roots = await tx<
            { id: number }[]
        >`SELECT id FROM catalog_pages WHERE parent_id IS NULL FOR UPDATE`;
        if (roots.length !== 1) throw new Error('Expected one catalog root.');
        const [gallery] = await tx<{ id: number }[]>`
            SELECT p.id FROM catalog_pages p JOIN catalog_pages tab ON p.parent_id=tab.id
            WHERE tab.parent_id=${roots[0].id} AND tab.name=${layoutTestTabName}
              AND p.name=${layoutTestTabName + '_bots'} AND p.layout='bots' AND p.has_content`;
        const stock = await tx<SourceBot[]>`
            SELECT i.page_id AS pageId, b.id AS assetId, i.catalog_name AS code, i.extradata AS data,
                   i.cost_credits AS credits, i.cost_points AS points, i.amount AS quantity,
                   i.order_number AS sortOrder, CAST(i.club_only AS CHAR) + 0 AS clubLevel,
                   CAST(b.allow_gift AS CHAR) + 0 AS canGift, i.limited_sells AS limited
            FROM ${tx(source)}.catalog_items i
            JOIN ${tx(source)}.catalog_pages p ON p.id=i.page_id
            JOIN ${tx(source)}.items_base b ON i.item_ids=CAST(b.id AS CHAR)
            WHERE p.page_layout='bots' AND p.enabled='1' AND p.visible='1' AND b.type='r'
            ORDER BY i.order_number,i.id`;
        if (!stock.length)
            throw new Error('No bot offers found in the source catalog.');
        let added = 0;
        for (const bot of stock) {
            const figure = bot.data
                .split(';')
                .find(field => field.startsWith('figure:'))
                ?.slice(7);
            if (!figure || bot.points !== 0 || bot.limited !== 0)
                throw new Error(
                    'Expected a figure and standard credit pricing for ' + bot.code,
                );
            const [page] = await tx<{ id: number }[]>`
                SELECT id FROM catalog_pages WHERE id=${bot.pageId} AND layout='bots' AND has_content`;
            if (!page)
                throw new Error(
                    'Missing the corresponding Turbo Bots page ' + bot.pageId,
                );
            for (const pageId of new Set(gallery ? [page.id, gallery.id] : [page.id])) {
                const existing = await tx<{ product_type: string; asset_id: number }[]>`
                    SELECT d.product_type,d.asset_id FROM catalog_offers o
                    LEFT JOIN catalog_products d ON d.offer_id=o.id
                    WHERE o.page_id=${pageId} AND o.localization_id=${bot.code}`;
                if (existing.length) {
                    if (
                        existing.length !== 1 ||
                        existing[0].product_type !== 'Robot' ||
                        existing[0].asset_id !== bot.assetId
                    )
                        throw new Error(
                            'Conflicting offer on page ' + pageId + ': ' + bot.code,
                        );
                    continue;
                }
                await tx`INSERT INTO catalog_offers
                    (page_id,localization_id,cost_credits,can_gift,can_bundle,club_level,sort_order,visible)
                    VALUES (${pageId},${bot.code},${bot.credits},${bot.canGift},0,${bot.clubLevel},${bot.sortOrder},1)`;
                await tx`INSERT INTO catalog_products (offer_id,product_type,asset_id,extra_param,quantity)
                    VALUES (LAST_INSERT_ID(),'Robot',${bot.assetId},${figure},${bot.quantity})`;
                added++;
            }
        }
        return { sourceOffers: stock.length, offersAdded: added };
    });
    console.log(result);
} finally {
    await sql.close();
}
