/** The exact catalog_pages.layout string survives on the page. Only explicit aliases
 * share presentation. Purchase policy is independent of whether a page can render. */
type Policy =
    | 'offers'
    | 'membership'
    | 'archive'
    | 'guild'
    | 'customization'
    | 'service'
    | 'information';

const templates = {
    default_3x3: 'offers',
    default_3x3_color_grouping: 'offers',
    sold_ltd_items: 'archive',
    spaces_new: 'offers',
    single_bundle: 'offers',
    soundmachine: 'offers',
    petcustomization: 'offers',
    badge_display: 'customization',
    guild_custom_furni: 'guild',
    guild_forum: 'guild',
    guild_frontpage: 'service',
    pets: 'customization',
    pets2: 'information',
    pets3: 'information',
    trophies: 'customization',
    recolorable_furniture: 'customization',
    frontpage_featured: 'information',
    info_duckets: 'information',
    info_loyalty: 'information',
    info_rentables: 'information',
    monkey: 'information',
    marketplace: 'service',
    marketplace_own_items: 'service',
    recent_purchases: 'archive',
    builders_club_addons: 'service',
    builders_club_frontpage: 'service',
    builders_club_loyalty: 'service',
    club_buy: 'membership',
    club_gifts: 'service',
    loyalty_vip_buy: 'service',
    vip_buy: 'membership',
    recycler: 'service',
    recycler_info: 'information',
    recycler_prizes: 'service',
    roomads: 'service',
} as const satisfies Record<string, Policy>;

export type CatalogPageTemplate = keyof typeof templates;

// habbo-catalog-com manifest aliases, plus the spellings used by Turbo's catalog.
const aliases = {
    bots: 'default_3x3',
    clothing: 'default_3x3',
    default_3x3_extrainfo: 'default_3x3',
    pixeleffects: 'default_3x3',
    frontpage4: 'frontpage_featured',
    guild_furni: 'guild_custom_furni',
    guilds: 'guild_frontpage',
    niko: 'monkey',
} as const satisfies Record<string, CatalogPageTemplate>;

function hasKey<T extends object>(
    record: T,
    key: string,
): key is Extract<keyof T, string> {
    return Object.hasOwn(record, key);
}

export function resolveCatalogLayout(code: string) {
    const template = hasKey(aliases, code) ? aliases[code] : code;
    return hasKey(templates, template)
        ? { template, policy: templates[template] }
        : undefined;
}

export const catalogLayoutCodes = [
    ...Object.keys(templates),
    ...Object.keys(aliases),
].sort();
