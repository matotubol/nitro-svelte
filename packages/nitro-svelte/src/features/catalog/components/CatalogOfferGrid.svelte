<script lang="ts">
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { catalog } from '../catalog.state.svelte';
    import { catalogGridCellSize, CATALOG_GRID_GAP } from '../catalogGridItem';
    import type { CatalogOffer } from '../catalogOffer';
    import CatalogOfferTile from './CatalogOfferTile.svelte';

    const { offers = catalog.visibleOffers }: { offers?: readonly CatalogOffer[] } =
        $props();
    let width = $state(0);
    let height = $state(0);
    let top = $state(0);
    const cell = $derived(catalogGridCellSize(offers));
    const columns = $derived(
        Math.max(
            1,
            Math.floor((width + CATALOG_GRID_GAP) / (cell.width + CATALOG_GRID_GAP)),
        ),
    );
    const rowHeight = $derived(Math.max(42, cell.height));
    const rows = $derived(Math.ceil(offers.length / columns));
    const first = $derived(
        Math.max(0, Math.min(rows - 1, Math.floor(top / rowHeight)) - 1),
    );
    const last = $derived(Math.min(rows, first + Math.ceil(height / rowHeight) + 3));
</script>

<!-- Turbo serves pages with over a thousand offers. Keep their native scroll extent,
     and only allocate artwork, Flash labels and buttons for the visible rows. -->
<div class="h-full min-h-0 p-1" bind:clientHeight={height}>
    <ScrollArea
        variant={3}
        class="h-full min-h-0"
        onscroll={event => (top = event.currentTarget.scrollTop)}
    >
        <div
            class="relative"
            bind:clientWidth={width}
            style:height={rows * rowHeight + 'px'}
        >
            <div
                class="absolute left-0 grid"
                style:top={first * rowHeight + 'px'}
                style:grid-template-columns={'repeat(' +
                    columns +
                    ', ' +
                    cell.width +
                    'px)'}
                style:grid-auto-rows={rowHeight + 'px'}
                style:column-gap={CATALOG_GRID_GAP + 'px'}
            >
                {#each offers.slice(first * columns, last * columns) as offer (offer.offerId)}
                    <div><CatalogOfferTile {offer} /></div>
                {/each}
            </div>
        </div>
    </ScrollArea>
</div>
