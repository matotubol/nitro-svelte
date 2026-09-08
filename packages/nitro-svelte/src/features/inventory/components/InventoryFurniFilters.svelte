<script lang="ts">
    import type {
        InventoryMainFilterEnum,
        InventoryTypeFilterEnum,
    } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Select from '#base/ui/controls/Select.svelte';

    import { inventory } from '../inventory.state.svelte';
    import { INVENTORY_MAIN_FILTERS } from '../inventoryFilter';
    import { mainFilterLabel, typeFilterLabel } from '../inventoryLabels';
</script>

<Border variant={3} tint="#cacaca" class="h-full w-full">
    <Border variant={0} class="absolute top-[3px] left-[4px] h-[20px] w-[139px]">
        <input
            class="absolute top-[2px] left-[3px] h-[15px] w-[122px] border-0 bg-transparent p-0 text-[12px] leading-[15px] text-black focus:outline-none"
            aria-label={i18n.t('generic.search', 'Search')}
            value={inventory.searchText}
            oninput={event => inventory.setSearchText(event.currentTarget.value)}
        />
        {#if inventory.searchText}
            <button
                type="button"
                class="absolute top-0 left-[120px] grid size-[20px] place-items-center bg-transparent"
                aria-label={i18n.t('generic.clear', 'Clear search')}
                onclick={() => inventory.setSearchText('')}
                ><img
                    src="/assets/images/layouts/inventory_clear_filter.png"
                    alt=""
                    class="[image-rendering:pixelated]"
                /></button
            >
        {/if}
    </Border>
    <div class="absolute top-[2px] left-[150px] h-[21px] w-[119px]">
        <Select
            label={i18n.t('inventory.furni.filter.main', 'Placement')}
            value={inventory.mainFilter}
            options={INVENTORY_MAIN_FILTERS.map(value => ({
                value,
                label: mainFilterLabel(value),
            }))}
            onchange={(value: InventoryMainFilterEnum) =>
                inventory.setMainFilter(value)}
        />
    </div>
    <div class="absolute top-[2px] left-[274px] h-[21px] w-[119px]">
        <Select
            label={i18n.t('inventory.furni.filter.type', 'Type')}
            value={inventory.typeFilter}
            options={inventory.typeFilters.map(value => ({
                value,
                label: typeFilterLabel(value),
            }))}
            onchange={(value: InventoryTypeFilterEnum) =>
                inventory.setTypeFilter(value)}
        />
    </div>
</Border>
