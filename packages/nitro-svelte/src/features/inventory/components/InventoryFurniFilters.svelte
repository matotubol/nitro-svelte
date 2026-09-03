<script lang="ts">
    import type {
        InventoryMainFilterEnum,
        InventoryTypeFilterEnum,
    } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import SearchInput from '#base/ui/SearchInput.svelte';

    import { inventory } from '../inventory.state.svelte';
    import { INVENTORY_MAIN_FILTERS } from '../inventoryFilter';
    import { mainFilterLabel, typeFilterLabel } from '../inventoryLabels';

    /*
     * `inventory.xml` draws these as flash `dropmenu` controls; native selects carry the
     * same behaviour with keyboard and screen-reader support this package would
     * otherwise have to rebuild, and `nitro-field` is the shared skin every other form
     * control here already wears.
     *
     * The box is a control, not the filter — the filter is state, because the grid reads
     * it — and this one filters a list already in hand, so it applies per keystroke
     * rather than on Enter.
     */
    let searchText = $state(inventory.searchText);

    const applySearch = (text: string) => inventory.setSearchText(text);
</script>

<div class="filters">
    <SearchInput
        bind:value={searchText}
        placeholder={i18n.t('generic.search', 'Search')}
        oninput={applySearch}
    />

    <select
        class="nitro-field"
        aria-label={i18n.t('inventory.furni.filter.main', 'Placement')}
        value={inventory.mainFilter}
        onchange={event =>
            inventory.setMainFilter(
                event.currentTarget.value as InventoryMainFilterEnum,
            )}
    >
        {#each INVENTORY_MAIN_FILTERS as filter (filter)}
            <option value={filter}>{mainFilterLabel(filter)}</option>
        {/each}
    </select>

    <select
        class="nitro-field"
        aria-label={i18n.t('inventory.furni.filter.type', 'Type')}
        value={inventory.typeFilter}
        onchange={event =>
            inventory.setTypeFilter(
                event.currentTarget.value as InventoryTypeFilterEnum,
            )}
    >
        {#each inventory.typeFilters as filter (filter)}
            <option value={filter}>{typeFilterLabel(filter)}</option>
        {/each}
    </select>
</div>

<style>
    .filters {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 4px;
    }

    .filters :global(.search-input) {
        flex: 1 1 auto;
    }

    .filters select {
        width: 130px;
        flex: 0 0 auto;
    }
</style>
