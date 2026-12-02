<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { inventory } from '../inventory.state.svelte';
    import { inventoryLayout as layout } from '../layouts/inventoryLayout';
    import { regionStyle } from '#base/ui/layout/layout';
    import InventoryFurniTile from './InventoryFurniTile.svelte';
    import InventoryPageNumbers from './InventoryPageNumbers.svelte';
    const grid = layout.regions.grid_container;
</script>

<div style={regionStyle(grid, { ...layout.regions.item_grid, vertical: 'stretch' })}>
    {#key inventory.currentPage}
        <ScrollArea
            variant={3}
            class="size-full overflow-x-hidden"
            aria-label={i18n.t('inventory.furni', 'Furniture')}
        >
            <div
                class="grid grid-cols-[repeat(auto-fill,42px)] content-start gap-[2px]"
            >
                {#each inventory.pageGroups as group (group.groupId)}<InventoryFurniTile
                        {group}
                    />{/each}
            </div>
        </ScrollArea>
    {/key}
</div>
{#if inventory.pageCount > 1}
    <div
        style={regionStyle(grid, {
            ...layout.regions.item_grid_pages,
            vertical: 'end',
        })}
    >
        <InventoryPageNumbers
            pages={inventory.pageCount}
            current={inventory.currentPage}
            onchange={(page: number) => inventory.changePage(page)}
        />
    </div>
{/if}
