import { BadgeRarity, MAX_EQUIPPED_BADGES } from '@nitrodevco/nitro-api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

export type InventoryBadge = {
    id: number;
    code: string;
    ownerCount: number;
    rarity: number;
    unseen?: boolean;
};
export type EquippedBadge = Omit<InventoryBadge, 'id' | 'unseen'> & { slot: number };
export type BadgeFilter = 'all' | 'normal' | 'achievements';
export const BADGE_PAGE_SIZE = 200;
export const ALL_BADGE_RARITIES = -1;
export const COMMON_BADGE_RARITIES = -2;

export const mergeBadgeInventory = (
    badges: readonly InventoryBadge[],
    grants: readonly InventoryBadge[],
): InventoryBadge[] => {
    const merged = new Map(
        badges
            .filter(badge => badge.id > 0 && badge.code)
            .map(badge => [badge.code, badge]),
    );
    for (const badge of grants) merged.set(badge.code, badge);
    return [...merged.values()].sort((a, b) => Number(!!b.unseen) - Number(!!a.unseen));
};

export const normalizeEquippedBadges = (
    badges: readonly EquippedBadge[],
): EquippedBadge[] => {
    const codes = new Set<string>();
    const slots = new Set<number>();
    return badges
        .filter(badge => {
            if (
                !badge.code ||
                !Number.isInteger(badge.slot) ||
                badge.slot < 1 ||
                badge.slot > MAX_EQUIPPED_BADGES ||
                codes.has(badge.code) ||
                slots.has(badge.slot)
            )
                return false;
            codes.add(badge.code);
            slots.add(badge.slot);
            return true;
        })
        .toSorted((a, b) => a.slot - b.slot);
};

export const badgeName = (code: string): string => i18n.t(`badge_name_${code}`, code);
export const badgeDescription = (code: string): string =>
    i18n.t(`badge_desc_${code}`, '');
export const isStandaloneRarity = (rarity: number, uncommon: boolean): boolean =>
    rarity >= BadgeRarity.Rare || (uncommon && rarity === BadgeRarity.Uncommon);

export const badgeRarityFilters = (
    badges: readonly InventoryBadge[],
    uncommon: boolean,
): number[] => {
    const tiers = [
        ...new Set(
            badges
                .filter(badge => isStandaloneRarity(badge.rarity, uncommon))
                .map(badge => badge.rarity),
        ),
    ].sort((a, b) => a - b);
    return [
        ALL_BADGE_RARITIES,
        ...(badges.some(badge => !isStandaloneRarity(badge.rarity, uncommon))
            ? [COMMON_BADGE_RARITIES]
            : []),
        ...tiers,
    ];
};

export const passesBadgeFilter = (
    badge: InventoryBadge,
    filter: BadgeFilter,
    rarity: number,
    search: string,
    uncommon: boolean,
): boolean => {
    const achievement = badge.code.startsWith('ACH_');
    if (
        (filter === 'normal' && achievement) ||
        (filter === 'achievements' && !achievement)
    )
        return false;
    if (rarity === COMMON_BADGE_RARITIES) {
        if (isStandaloneRarity(badge.rarity, uncommon)) return false;
    } else if (rarity !== ALL_BADGE_RARITIES && badge.rarity !== rarity) return false;
    const term = search.toLowerCase();
    return (
        !term ||
        badgeName(badge.code).toLowerCase().includes(term) ||
        badgeDescription(badge.code).toLowerCase().includes(term)
    );
};

/** One outstanding list request per connection; duplicates replace their fragment. */
export class BadgeInventoryFragments {
    private epoch = -1;
    private fragments: (readonly InventoryBadge[] | undefined)[] = [];

    accept(
        epoch: number,
        total: number,
        index: number,
        badges: readonly InventoryBadge[],
    ): InventoryBadge[] | undefined {
        if (
            !Number.isInteger(total) ||
            total < 1 ||
            total > 10000 ||
            !Number.isInteger(index) ||
            index < 0 ||
            index >= total
        )
            return undefined;
        if (this.epoch !== epoch || this.fragments.length !== total) {
            this.epoch = epoch;
            this.fragments = Array.from({ length: total });
        }
        this.fragments[index] = badges;
        if (this.fragments.some(fragment => fragment === undefined)) return undefined;
        const result = this.fragments.flatMap(fragment => fragment ?? []);
        this.fragments = [];
        return result;
    }
}
