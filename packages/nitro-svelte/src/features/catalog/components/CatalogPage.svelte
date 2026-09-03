<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { catalog } from '../catalog.state.svelte';
    import CatalogOfferGrid from './CatalogOfferGrid.svelte';
    import CatalogProductPreview from './CatalogProductPreview.svelte';
    import CatalogPurchase from './CatalogPurchase.svelte';

    /*
     * The page body: preview above, offers in the middle, the purchase bar pinned below.
     * The flash catalog picks this arrangement by the page's layout code and falls back
     * to it for every code it does not know — which is nearly all of them, so this stays
     * one layout until a second one earns the switch.
     */
    const isEmpty = $derived(
        !catalog.isBusy && !!catalog.activePage && catalog.visibleOffers.length === 0,
    );
</script>

<div class="preview">
    <CatalogProductPreview />
</div>

<div class="grid" class:busy={catalog.isBusy}>
    {#if isEmpty}
        <span class="placeholder">
            {catalog.searchText.length
                ? i18n.t('catalog.search.noresults', 'Nothing matches that search.')
                : i18n.t('catalog.page.empty', 'This page has nothing for sale.')}
        </span>
    {:else}
        <CatalogOfferGrid />
    {/if}
</div>

<div class="purchase">
    <CatalogPurchase />
</div>

<style>
    .preview {
        position: relative;
        height: 168px;
        flex: 0 0 auto;
        margin-bottom: 5px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.35);
        overflow: hidden;
    }

    .grid {
        min-height: 0;
        flex: 1 1 auto;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
        overflow: hidden;
    }

    /* the previous page stays legible under the wait rather than blanking to nothing */
    .grid.busy {
        opacity: 0.5;
    }

    .placeholder {
        display: block;
        padding: 8px;
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
    }

    .purchase {
        height: 56px;
        flex: 0 0 auto;
        margin-top: 5px;
    }
</style>
