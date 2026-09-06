<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { catalog } from '../catalog.state.svelte';
    import CatalogDefaultLayout from '../layouts/CatalogDefaultLayout.svelte';
    import CatalogOfferGrid from './CatalogOfferGrid.svelte';
    import CatalogProductPreview from './CatalogProductPreview.svelte';
    import CatalogPurchase from './CatalogPurchase.svelte';

    // The default template remains the fallback until another page layout is ported.
    const isEmpty = $derived(
        !catalog.isBusy && !!catalog.activePage && catalog.visibleOffers.length === 0,
    );
</script>

<CatalogDefaultLayout busy={catalog.isBusy}>
    {#snippet preview()}
        <CatalogProductPreview />
    {/snippet}
    {#snippet offers()}
        {#if isEmpty}
            <span class="block p-2 text-[11px] text-white/45">
                {catalog.searchText.length
                    ? i18n.t('catalog.search.noresults', 'Nothing matches that search.')
                    : i18n.t('catalog.page.empty', 'This page has nothing for sale.')}
            </span>
        {:else}
            <CatalogOfferGrid />
        {/if}
    {/snippet}
    {#snippet purchase()}
        <CatalogPurchase />
    {/snippet}
</CatalogDefaultLayout>
