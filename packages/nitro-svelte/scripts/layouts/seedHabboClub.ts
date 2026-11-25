import { ClubLevelEnum } from '@nitrodevco/nitro-api';
import type { SQL } from 'bun';
import { openCatalogDatabase } from './catalogDatabase';

const plans = [
    { months: 1, credits: 100 },
    { months: 3, credits: 250 },
    { months: 6, credits: 500 },
];

// Match sprite as well as class name: some hotels also import modern variants
// under the same furniture name as the classic Club Sofa.
const classicGifts = [
    { code: 'club_sofa', sprite: 267, daysRequired: 1 },
    { code: 'hc_lmp', sprite: 1529, daysRequired: 1 },
    { code: 'hc_tv', sprite: 2069, daysRequired: 2 },
    { code: 'hc_btlr', sprite: 2075, daysRequired: 10 },
];

async function seedGifts(tx: SQL) {
    const existing = await tx<
        { layout: string }[]
    >`SELECT layout FROM catalog_pages WHERE name='club_gifts' FOR UPDATE`;
    if (!existing.length) {
        const inserted = await tx`INSERT INTO catalog_pages
            (parent_id,name,localization,layout,icon,image_data,text_data,sort_order,visible,has_content,min_rank)
            SELECT parent_id,'club_gifts','HC Gifts','club_gifts',icon,image_data,JSON_ARRAY(),sort_order+1,visible,1,min_rank
            FROM catalog_pages WHERE name='habbo_club' AND layout IN ('club_buy','vip_buy')`;
        if (inserted.affectedRows !== 1)
            throw new Error('A single habbo_club page is required to place HC Gifts.');
    } else if (existing.length !== 1 || existing[0].layout !== 'club_gifts') {
        throw new Error('The club_gifts navigation name is already in use.');
    } else {
        await tx`UPDATE catalog_pages SET localization='HC Gifts'
            WHERE name='club_gifts' AND BINARY localization='Monthly HC Gifts'`;
    }
    let added = 0;
    for (const { code, sprite, daysRequired } of classicGifts) {
        if ((await tx`SELECT id FROM catalog_club_gifts WHERE code=${code}`).length)
            continue;
        const inserted =
            await tx`INSERT INTO catalog_club_gifts (code,definition_id,days_required)
            SELECT ${code},id,${daysRequired} FROM furniture_definitions WHERE type='Floor' AND name=${code} AND sprite_id=${sprite}`;
        if (inserted.affectedRows !== 1)
            throw new Error('Expected one classic furniture definition for ' + code);
        added++;
    }
    return added;
}

const sql = openCatalogDatabase();
try {
    const result = await sql.begin(async tx => {
        const pages = await tx<{ id: number }[]>`
            SELECT id FROM catalog_pages WHERE layout IN ('club_buy', 'vip_buy')
            AND has_content ORDER BY id FOR UPDATE`;
        if (!pages.length)
            throw new Error('No club_buy or vip_buy catalog pages found.');

        let added = 0;
        for (const page of pages) {
            const existing = await tx<{ quantity: number }[]>`
                SELECT d.quantity FROM catalog_offers o JOIN catalog_products d ON d.offer_id = o.id
                WHERE o.page_id = ${page.id} AND d.product_type = 'HabboClub' AND d.asset_id = ${ClubLevelEnum.Vip}`;
            for (const { months, credits } of plans) {
                if (existing.some(product => product.quantity === months)) continue;
                await tx`INSERT INTO catalog_offers
                    (page_id, localization_id, cost_credits, cost_currency, can_gift, can_bundle, club_level, visible, sort_order)
                    VALUES (${page.id}, ${'hc_' + months + '_months'}, ${credits}, 0, 0, 0, 0, 1, ${months})`;
                await tx`INSERT INTO catalog_products (offer_id, product_type, asset_id, quantity)
                    VALUES (LAST_INSERT_ID(), 'HabboClub', ${ClubLevelEnum.Vip}, ${months})`;
                added++;
            }
        }
        return {
            pages: pages.length,
            offersAdded: added,
            giftsAdded: await seedGifts(tx),
        };
    });
    console.log(result);
} finally {
    await sql.close();
}
