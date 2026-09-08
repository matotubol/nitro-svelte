<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { catalog } from '../catalog.state.svelte';
    import CatalogDefaultLayout from '../layouts/CatalogDefaultLayout.svelte';
    import CatalogOfferGrid from './CatalogOfferGrid.svelte';
    import CatalogProductPreview from './CatalogProductPreview.svelte';
    import CatalogPurchase from './CatalogPurchase.svelte';

    import type { CatalogLayoutProps } from '../catalogLayouts';
    const { page }: CatalogLayoutProps = $props();
    const isEmpty = $derived(
        page.offers.length === 0 || catalog.visibleOffers.length === 0,
    );
</script>

<CatalogDefaultLayout busy={catalog.isBusy}>
    {#snippet preview()}
        <CatalogProductPreview />
    {/snippet}
    {#snippet offers()}
        {#if isEmpty}
            <span class="block p-2 text-[11px] text-[#666]">
                {catalog.pageFilter.text.length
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
