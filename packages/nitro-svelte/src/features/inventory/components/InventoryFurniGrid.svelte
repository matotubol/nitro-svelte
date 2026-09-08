<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { inventory } from '../inventory.state.svelte';
    import InventoryFurniTile from './InventoryFurniTile.svelte';
</script>

<ScrollArea
    variant={3}
    class="h-[221px] w-[284px] overflow-x-hidden"
    aria-label={i18n.t('inventory.furni', 'Furniture')}
>
    {#if inventory.visibleGroups.length === 0}
        <div class="grid h-full place-items-center px-3 text-center text-[11px]">
            {i18n.t('inventory.furni.empty.filtered', 'Nothing matches this filter')}
        </div>
    {:else}
        <div class="grid grid-cols-[repeat(6,42px)] content-start gap-[2px]">
            {#each inventory.visibleGroups as group (group.groupId)}
                <InventoryFurniTile {group} />
            {/each}
        </div>
    {/if}
</ScrollArea>
