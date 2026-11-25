import type { CatalogPageTemplate } from './catalogPageLayouts';

// Turbo has catalog rows for these pages but its corresponding service handlers
// currently return without a result. Keep that state distinct from an empty offer list.
const messages: Partial<Record<CatalogPageTemplate, string>> = {
    builders_club_addons: 'Builder add-ons are unavailable on this hotel.',
    builders_club_frontpage:
        'In-client Builders Club subscriptions are unavailable on this hotel.',
    builders_club_loyalty: 'Builder loyalty rewards are unavailable on this hotel.',
    loyalty_vip_buy: 'Club memberships are unavailable on this hotel.',
    marketplace: 'Marketplace listings are unavailable on this hotel.',
    marketplace_own_items:
        'Marketplace sales and credit redemption are unavailable on this hotel.',
    guild_frontpage: 'Group creation is unavailable on this hotel.',
    guild_forum: 'Group forums are unavailable on this hotel.',
    guild_custom_furni: 'Group furniture customization is unavailable on this hotel.',
    recycler: 'Furniture recycling is unavailable on this hotel.',
    recycler_prizes: 'Recycler prizes are unavailable on this hotel.',
    roomads: 'Room promotion purchases are unavailable on this hotel.',
    trophies: 'Inscribed trophy purchases are unavailable on this hotel.',
    recolorable_furniture: 'Custom furniture colours are unavailable on this hotel.',
};

export function catalogServiceText(template: CatalogPageTemplate): string | undefined {
    return messages[template];
}
