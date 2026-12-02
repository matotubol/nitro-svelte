<script lang="ts">
    import type {
        InventoryMainFilterEnum,
        InventoryTypeFilterEnum,
    } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Select from '#base/ui/controls/Select.svelte';

    import InventorySearchField from './InventorySearchField.svelte';
    import { inventory } from '../inventory.state.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    let draft = $derived(inventory.searchText);
    import { INVENTORY_MAIN_FILTERS } from '../inventoryFilter';
    import { mainFilterLabel, typeFilterLabel } from '../inventoryLabels';
</script>

{#snippet option(label: string)}<FlashLabel
        text={label}
        textStyle="u_regular"
        onloadfont={loadFlashFont}
    />{/snippet}

<Border variant={3} tint="#cacaca" class="h-full w-full">
    <InventorySearchField
        bind:value={draft}
        onchange={(text: string) => inventory.setSearchText(text)}
    />
    <div class="absolute top-[2px] left-[150px] h-[21px] w-[119px]">
        <Select
            label={i18n.t('inventory.furni.filter.main', 'Placement')}
            value={inventory.mainFilter}
            options={INVENTORY_MAIN_FILTERS.map(value => ({
                value,
                label: mainFilterLabel(value),
            }))}
            labelContent={option}
            onchange={(value: InventoryMainFilterEnum) => {
                inventory.setSearchText(draft);
                inventory.setMainFilter(value);
            }}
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
            labelContent={option}
            onchange={(value: InventoryTypeFilterEnum) => {
                inventory.setSearchText(draft);
                inventory.setTypeFilter(value);
            }}
        />
    </div>
</Border>
