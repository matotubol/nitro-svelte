<script lang="ts">
    import { catalog } from '../catalog.state.svelte';
    import { CATALOG_GRID_GAP, catalogGridCellSize } from '../catalogGridItem';
    import CatalogOfferTile from './CatalogOfferTile.svelte';

    /*
     * One cell size for the whole page rather than per tile: the offers on a page rarely
     * price the same way, and a grid whose rows change height as prices vary reads as
     * broken. The widest and tallest template on the page wins.
     */
    const cell = $derived(catalogGridCellSize(catalog.visibleOffers));
</script>

<div
    class="grid"
    style:grid-template-columns="repeat(auto-fill, {cell.width}px)"
    style:grid-auto-rows="{cell.height}px"
    style:gap="0 {CATALOG_GRID_GAP}px"
>
    {#each catalog.visibleOffers as offer (offer.offerId)}
        <CatalogOfferTile {offer} />
    {/each}
</div>

<style>
    .grid {
        display: grid;
        height: 100%;
        align-content: start;
        justify-content: start;
        padding: 3px;
        overflow-x: hidden;
        overflow-y: auto;
    }
</style>
