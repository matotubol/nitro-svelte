<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { inventory } from '../inventory.state.svelte';
    import InventoryFurniTile from './InventoryFurniTile.svelte';

    /*
     * `item_grid` is a plain auto-fill of 42px cells: the strip has no per-item layout
     * variation to size around (unlike the catalog, where the cell grows with the price
     * lines), so the column count follows the panel instead of being pinned at the XML's
     * six.
     */
    const isEmpty = $derived(inventory.visibleGroups.length === 0);
</script>

<div class="grid" class:empty={isEmpty}>
    {#if isEmpty}
        <span class="message">
            {inventory.strip.groups.length
                ? i18n.t(
                      'inventory.furni.empty.filtered',
                      'Nothing matches this filter',
                  )
                : i18n.t('inventory.empty.title', 'Your inventory is empty')}
        </span>
    {:else}
        {#each inventory.visibleGroups as group (group.groupId)}
            <InventoryFurniTile {group} />
        {/each}
    {/if}
</div>

<style>
    .grid {
        display: grid;
        min-width: 0;
        flex: 1 1 auto;
        align-content: start;
        justify-content: start;
        gap: 2px;
        grid-template-columns: repeat(auto-fill, 42px);
        padding: 3px;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.25);
        overflow-x: hidden;
        overflow-y: auto;
    }

    .grid.empty {
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .message {
        padding: 0 12px;
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
        text-align: center;
    }
</style>
