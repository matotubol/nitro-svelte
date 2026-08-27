<script lang="ts">
    import { NavigatorActionAllowedType, NavigatorViewModeType } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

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
    const isTiles = $derived(navigator.viewModeOf(block) === NavigatorViewModeType.Tiles);

    /*
     * `getOpenCategoryElement` swaps the collapse arrow out for a back arrow once the
     * server says this block is a drill-down. "Show more" and "back" are the same call
     * on different codes: the server decides which by what it allows.
     */
    const isDrillDown = $derived(block.actionAllowed === NavigatorActionAllowedType.Back);
    const canShowMore = $derived(
        block.actionAllowed === NavigatorActionAllowedType.Collapsed ||
            block.actionAllowed === NavigatorActionAllowedType.Expanded,
    );

    // the official view's categories are the hotel's, not something a player picked out
    const canSave = $derived(!navigator.searchCode.includes(NAVIGATOR_OFFICIAL_VIEW));

    const caption = $derived(
        block.title.length
            ? block.title
            : i18n.t(`navigator.searchcode.title.${block.searchCode}`, block.searchCode),
    );
</script>

<section class="block">
    <header class="header">
        {#if isDrillDown}
            <button
                type="button"
                class="control"
                aria-label={i18n.t('navigator.back', 'Back')}
                onclick={() => navigator.search(block.searchCode)}
            >
                <span class="habbo-icon icon-nav-mini"></span>
            </button>
        {:else}
            <button
                type="button"
                class="control"
                aria-expanded={!collapsed}
                aria-label={collapsed
                    ? i18n.t('navigator.tooltip.category.expand', 'Expand')
                    : i18n.t('navigator.tooltip.category.collapse', 'Collapse')}
                onclick={() => navigator.toggleCollapsed(block.searchCode)}
            >
                <span class="habbo-icon" class:icon-nav-plus={collapsed} class:icon-nav-minus={!collapsed}></span>
            </button>
        {/if}

        <button
            type="button"
            class="caption"
            title={caption}
            onclick={() => navigator.toggleCollapsed(block.searchCode)}
        >
            {caption}
        </button>

        <div class="controls">
            {#if !collapsed}
                <button
                    type="button"
                    class="control"
                    aria-label={isTiles
                        ? i18n.t('navigator.tooltip.rows', 'List')
                        : i18n.t('navigator.tooltip.tiles', 'Thumbnails')}
                    onclick={() =>
                        navigator.changeViewMode(
                            block.searchCode,
                            isTiles ? NavigatorViewModeType.Rows : NavigatorViewModeType.Tiles,
                        )}
                >
                    <span class="habbo-icon" class:icon-nav-inline={isTiles} class:icon-nav-thumbnail={!isTiles}></span>
                </button>
            {/if}
            {#if canShowMore}
                <button
                    type="button"
                    class="control"
                    aria-label={i18n.t('navigator.tooltip.category.show.more', 'Show more')}
                    onclick={() => navigator.search(block.searchCode)}
                >
                    <span class="habbo-icon icon-nav-show-more"></span>
                </button>
            {/if}
            {#if canSave}
                <button
                    type="button"
                    class="control"
                    aria-label={i18n.t('navigator.tooltip.add.saved.search', 'Save this search')}
                    onclick={() => navigator.saveSearch(block.searchCode, '')}
                >
                    <span class="habbo-icon icon-search_save"></span>
                </button>
            {/if}
        </div>
    </header>

    {#if !collapsed}
        <div class="body" class:tiles={isTiles}>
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

<style>
    .block {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .header {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 2px 2px 2px 0;
    }

    .caption {
        min-width: 0;
        flex: 1 1 auto;
        padding: 0;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.85);
        cursor: pointer;
        font-size: 11px;
        font-weight: 700;
        overflow: hidden;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .controls {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 2px;
    }

    .control {
        display: flex;
        align-items: center;
        padding: 1px 2px;
        border: 0;
        background: transparent;
        cursor: pointer;
        opacity: 0.6;
    }

    .control:hover {
        opacity: 1;
    }

    .body {
        display: flex;
        flex-direction: column;
        gap: 1px;
        padding-bottom: 4px;
    }

    /* the tile layout wraps rather than fixing three per row: the pane is resizable
       here, where flash's was not */
    .body.tiles {
        flex-direction: row;
        flex-wrap: wrap;
        gap: 4px;
    }
</style>
