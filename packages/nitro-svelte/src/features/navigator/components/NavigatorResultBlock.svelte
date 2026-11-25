<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import {
        NavigatorActionAllowedType,
        NavigatorViewModeType,
    } from '@nitrodevco/nitro-api';

    import { NAVIGATOR_SKIN } from '../navigatorSkin';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { navigator } from '../navigator.state.svelte';
    import type { NavigatorResultBlock } from '../navigatorRoom';
    import { NAVIGATOR_OFFICIAL_VIEW } from '../navigatorSearchCode';
    import NavigatorRoomRow from './NavigatorRoomRow.svelte';
    import NavigatorRoomTile from './NavigatorRoomTile.svelte';

    /*
     * `CategoryElementFactory` — one category. The header carries the collapse toggle,
     * the row/tile switch, the drill-down and the bookmark, in that order and right
     * aligned, the way `category_controls_itemlist` lays them out.
     */
    type Props = {
        block: NavigatorResultBlock;
    };

    const { block }: Props = $props();

    const collapsed = $derived(navigator.isCollapsed(block.searchCode));
    const isTiles = $derived(
        navigator.viewModeOf(block) === NavigatorViewModeType.Tiles,
    );

    /*
     * `getOpenCategoryElement` swaps the collapse arrow out for a back arrow once the
     * server says this block is a drill-down. "Show more" and "back" are the same call
     * on different codes: the server decides which by what it allows.
     */
    const isDrillDown = $derived(
        block.actionAllowed === NavigatorActionAllowedType.Back,
    );
    const canShowMore = $derived(
        block.actionAllowed === NavigatorActionAllowedType.Collapsed ||
            block.actionAllowed === NavigatorActionAllowedType.Expanded,
    );

    // the official view's categories are the hotel's, not something a player picked out
    const canSave = $derived(!navigator.searchCode.includes(NAVIGATOR_OFFICIAL_VIEW));

    const caption = $derived(
        block.title.length
            ? block.title
            : i18n.t(
                  `navigator.searchcode.title.${block.searchCode}`,
                  block.searchCode,
              ),
    );
</script>

<section class="flex shrink-0 flex-col gap-[5px] bg-white">
    <header
        class="flex items-center gap-1 pr-[14px] pl-[5px] {collapsed
            ? 'h-[26px]'
            : 'h-[30px]'}"
    >
        {#if isDrillDown}
            <RegionButton
                type="button"
                class="flex cursor-pointer items-center border-0 bg-transparent px-0.5 py-px"
                aria-label={i18n.t('navigator.back', 'Back')}
                onclick={() => navigator.search(block.searchCode)}
            >
                <span class="habbo-icon icon-nav-mini"></span>
            </RegionButton>
        {:else}
            <RegionButton
                type="button"
                class="flex cursor-pointer items-center border-0 bg-transparent px-0.5 py-px"
                aria-expanded={!collapsed}
                aria-label={collapsed
                    ? i18n.t('navigator.tooltip.category.expand', 'Expand')
                    : i18n.t('navigator.tooltip.category.collapse', 'Collapse')}
                onclick={() => navigator.toggleCollapsed(block.searchCode)}
            >
                <span
                    class="habbo-icon"
                    class:icon-nav-plus={collapsed}
                    class:icon-nav-minus={!collapsed}
                ></span>
            </RegionButton>
        {/if}

        <RegionButton
            type="button"
            class="min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left {NAVIGATOR_SKIN.heading}"
            title={caption}
            onclick={() => navigator.toggleCollapsed(block.searchCode)}
        >
            <FlashLabel
                text={caption}
                textStyle="u_regular"
                onloadfont={loadFlashFont}
                size={14}
                color={0x0f557b}
                truncate
            />
        </RegionButton>

        <div class="flex shrink-0 items-center gap-[5px]">
            {#if !collapsed}
                <RegionButton
                    type="button"
                    class="flex cursor-pointer items-center border-0 bg-transparent px-0.5 py-px"
                    aria-label={isTiles
                        ? i18n.t('navigator.tooltip.rows', 'List')
                        : i18n.t('navigator.tooltip.tiles', 'Thumbnails')}
                    onclick={() =>
                        navigator.changeViewMode(
                            block.searchCode,
                            isTiles
                                ? NavigatorViewModeType.Rows
                                : NavigatorViewModeType.Tiles,
                        )}
                >
                    <span
                        class="habbo-icon"
                        class:icon-nav-inline={isTiles}
                        class:icon-nav-thumbnail={!isTiles}
                    ></span>
                </RegionButton>
            {/if}
            {#if canShowMore}
                <RegionButton
                    type="button"
                    class="flex cursor-pointer items-center border-0 bg-transparent px-0.5 py-px"
                    aria-label={i18n.t(
                        'navigator.tooltip.category.show.more',
                        'Show more',
                    )}
                    onclick={() => navigator.search(block.searchCode)}
                >
                    <span class="habbo-icon icon-nav-show-more"></span>
                </RegionButton>
            {/if}
            {#if canSave}
                <RegionButton
                    type="button"
                    class="flex cursor-pointer items-center border-0 bg-transparent px-0.5 py-px"
                    aria-label={i18n.t(
                        'navigator.tooltip.add.saved.search',
                        'Save this search',
                    )}
                    onclick={() => navigator.saveSearch(block.searchCode, '')}
                >
                    <span class="habbo-icon icon-search_save"></span>
                </RegionButton>
            {/if}
        </div>
    </header>

    {#if !collapsed}
        <div
            class={[
                'flex px-1 pb-1',
                isTiles ? 'flex-wrap gap-x-[7px] gap-y-[5px]' : 'flex-col',
            ]}
        >
            {#each block.rooms as room, index (room.roomId)}
                {#if isTiles}
                    <NavigatorRoomTile {room} />
                {:else}
                    <NavigatorRoomRow {room} {index} />
                {/if}
            {/each}
        </div>
    {/if}
</section>
