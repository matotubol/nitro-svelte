<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { MAX_EQUIPPED_BADGES } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { badgeRaritySkin } from '#base/theme/skins/badgeRarity';
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';
    import BadgeRarityTag from '#base/ui/avatar/BadgeRarityTag.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import Select from '#base/ui/controls/Select.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ItemTile from '#base/ui/surfaces/ItemTile.svelte';
    import { inventoryBadges as badges } from '../inventoryBadges.state.svelte';
    import {
        ALL_BADGE_RARITIES,
        COMMON_BADGE_RARITIES,
        badgeDescription,
        badgeName,
    } from '../inventoryBadge';
    import type { BadgeFilter } from '../inventoryBadge';
    import { inventoryBadgesLayout as layout } from '../layouts/inventoryBadgesLayout';
    import InventoryBadgeTile from './InventoryBadgeTile.svelte';
    import InventorySearchField from './InventorySearchField.svelte';
    import InventoryPageNumbers from './InventoryPageNumbers.svelte';
    let draft = $derived(badges.searchText);

    const filters: readonly BadgeFilter[] = ['all', 'normal', 'achievements'];
    const filterLabel = (filter: BadgeFilter) =>
        i18n.t(
            'inventory.badges.filter.' +
                (filter === 'normal' ? 'normal_badges' : filter),
            {
                all: 'All badges',
                normal: 'Normal badges',
                achievements: 'Achievements',
            }[filter],
        );
    const rarityLabel = (rarity: number) => {
        if (rarity === ALL_BADGE_RARITIES)
            return i18n.t('inventory.badges.filter.rarity.all', 'All rarities');
        if (rarity === COMMON_BADGE_RARITIES)
            return i18n.t('inventory.badges.filter.rarity.common', 'Common');
        const { name } = badgeRaritySkin(rarity, badges.uncommonEnabled);
        return i18n.t(
            `badge.rarity.${name}`,
            name.charAt(0).toUpperCase() + name.slice(1),
        );
    };
    const selected = $derived(badges.selectedBadge);

    $effect(() => {
        if (!badges.isLoaded) badges.requestBadges();
    });
    $effect(() => () => badges.markSeen());
</script>

{#snippet option(label: string)}<FlashLabel
        text={label}
        textStyle="u_regular"
        onloadfont={loadFlashFont}
    />{/snippet}

<div class="relative h-full w-full">
    <div style={regionStyle(layout, layout.regions.options_container)}>
        <Border variant={3} tint="#cacaca" class="h-full w-full">
            <InventorySearchField
                bind:value={draft}
                onchange={(text: string) => badges.setSearchText(text)}
            />
            <div style={regionStyle(layout, layout.regions['filter.options'])}>
                <Select
                    label={i18n.t('inventory.badges.filter.type', 'Badge type')}
                    value={badges.filter}
                    options={filters.map(value => ({
                        value,
                        label: filterLabel(value),
                    }))}
                    labelContent={option}
                    onchange={(value: BadgeFilter) => {
                        badges.setSearchText(draft);
                        badges.setFilter(value);
                    }}
                />
            </div>
            <div style={regionStyle(layout, layout.regions['filter.rarity'])}>
                <Select
                    label={i18n.t('inventory.badges.filter.rarity', 'Rarity')}
                    value={badges.effectiveRarityFilter}
                    options={badges.rarityFilters.map(value => ({
                        value,
                        label: rarityLabel(value),
                    }))}
                    disabled={badges.rarityFilters.length <= 2}
                    labelContent={option}
                    onchange={(value: number) => {
                        badges.setSearchText(draft);
                        badges.setRarityFilter(value);
                    }}
                />
            </div>
        </Border>
    </div>
    {#key badges.currentPage + ':' + badges.filter + ':' + badges.effectiveRarityFilter + ':' + badges.searchText}
        <ScrollArea
            variant={3}
            style={regionStyle(layout, {
                ...layout.regions.inactive_items,
                vertical: 'stretch',
            })}
            aria-label={i18n.t('inventory.badges.inactivebadges', 'My badges')}
        >
            {#if badges.requestTimedOut}
                <div
                    class="grid h-full place-items-center px-3 text-center text-[11px]"
                    role="status"
                >
                    {i18n.t(
                        'inventory.badges.retry',
                        'Could not confirm your badges. Retry to refresh them.',
                    )}
                </div>
            {:else if !badges.isLoaded}
                <div class="grid h-full place-items-center" role="status">
                    {i18n.t('generic.loading', 'Loading…')}
                </div>
            {:else if badges.visibleBadges.length === 0}
                <div
                    class="grid h-full place-items-center px-3 text-center text-[11px]"
                >
                    {badges.badges.length === 0
                        ? i18n.t('inventory.badges.empty', 'You have no badges yet.')
                        : i18n.t(
                              'inventory.badges.empty.filtered',
                              'No unequipped badges match this filter.',
                          )}
                </div>
            {:else}
                <div class="grid grid-cols-[repeat(7,42px)] content-start gap-[2px]">
                    {#each badges.pageBadges as badge (badge.code)}<InventoryBadgeTile
                            {badge}
                        />{/each}
                </div>
            {/if}
        </ScrollArea>
    {/key}
    {#if badges.pageCount > 1}
        <nav
            style={regionStyle(layout, {
                ...layout.regions.item_grid_pages,
                vertical: 'end',
            })}
            class="flex gap-[4px] overflow-x-auto text-[10px] leading-[10px]"
            aria-label={i18n.t('inventory.badges.pages', 'Badge pages')}
        >
            <InventoryPageNumbers
                pages={badges.pageCount}
                current={badges.currentPage}
                onchange={(page: number) => badges.changePage(page)}
            />
        </nav>
    {/if}
    <strong
        style={regionStyle(layout, layout.regions.wearingTitle)}
        class="text-center text-[12px]"
    >
        <FlashLabel
            text={i18n.t('inventory.badges.activebadges', 'Badges in use')}
            textStyle="u_headline_small"
            onloadfont={loadFlashFont}
            center
            truncate
        />
    </strong>
    <div
        style={regionStyle(layout, layout.regions.active_items)}
        class="grid grid-cols-[repeat(3,42px)] content-start gap-[2px]"
    >
        {#each Array.from({ length: MAX_EQUIPPED_BADGES }, (_, index) => index + 1) as slot (slot)}
            {@const active = badges.equipped.find(badge => badge.slot === slot)}
            {@const badge = active
                ? badges.badges.find(item => item.code === active.code)
                : undefined}
            {#if badge}<InventoryBadgeTile {badge} />{:else}<ItemTile
                    filled={false}
                />{/if}
        {/each}
    </div>
    <div
        style={regionStyle(layout, {
            ...layout.regions.descriptionArea,
            vertical: 'end',
        })}
        aria-live="polite"
    >
        <Border variant={3} class="h-full w-full">
            {#if selected}
                <div style={regionStyle(layout, layout.regions.badge_image)}>
                    <BadgeImage code={selected.code} size={50} />
                </div>
                <div
                    class="absolute top-[3px] left-[63px] flex w-[271px] flex-col gap-[2px]"
                >
                    <strong class="w-[211px] text-[12px] leading-[17px]">
                        <FlashLabel
                            text={badgeName(selected.code)}
                            textStyle="u_headline_small"
                            onloadfont={loadFlashFont}
                            size={12}
                            truncate
                        />
                    </strong>
                    {#if badgeDescription(selected.code)}
                        <span class="text-[11px]">
                            <FlashLabel
                                text={badgeDescription(selected.code)}
                                textStyle="u_regular"
                                onloadfont={loadFlashFont}
                                size={11}
                                wrap={14}
                                maxLines={2}
                            />
                        </span>
                    {/if}
                    <div
                        class="flex max-w-[211px] items-center gap-[5px] overflow-hidden"
                    >
                        <BadgeRarityTag
                            rarity={selected.rarity}
                            uncommon={badges.uncommonEnabled}
                        />
                        {#if selected.ownerCount > 0 && selected.ownerCount < 1000}
                            <FlashLabel
                                text={i18n.t('badge.owner_count', '%count% owners', {
                                    count: String(selected.ownerCount),
                                })}
                                textStyle="u_regular"
                                onloadfont={loadFlashFont}
                                class="min-w-0 flex-1 text-[11px] text-[#555555]"
                                size={11}
                                color={0x555555}
                                truncate
                            />
                        {/if}
                    </div>
                </div>
            {/if}
            <div style={regionStyle(layout, layout.regions.wearBadge_button)}>
                <Button
                    variant={3}
                    class="h-full w-full"
                    disabled={!badges.requestTimedOut && !badges.canToggle}
                    onclick={() =>
                        badges.requestTimedOut
                            ? badges.retryRequest()
                            : badges.toggleSelected()}
                >
                    <FlashLabel
                        text={badges.requestTimedOut
                            ? i18n.t('generic.retry', 'Retry')
                            : badges.isSaving
                              ? i18n.t('generic.saving', 'Saving…')
                              : badges.selectedIsEquipped
                                ? i18n.t(
                                      'inventory.badges.clearbadge',
                                      'Take off badge',
                                  )
                                : i18n.t('inventory.badges.wearbadge', 'Wear badge')}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        center
                        truncate
                    />
                </Button>
            </div>
        </Border>
    </div>
</div>
