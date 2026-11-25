<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { catalog } from '../catalog.state.svelte';
    import CatalogSpecialInfo from '../components/CatalogSpecialInfo.svelte';
    import CatalogDefaultLayout from './CatalogDefaultLayout.svelte';
    import CatalogOfferGrid from '../components/CatalogOfferGrid.svelte';
    import CatalogProductPreview from '../components/CatalogProductPreview.svelte';
    import CatalogPurchase from '../components/CatalogPurchase.svelte';

    import CatalogVariantPicker from '../components/CatalogVariantPicker.svelte';
    import { offerFamilies } from './offerVariants';
    import type { CatalogLayoutProps } from './catalogPageRenderer';
    const { page }: CatalogLayoutProps = $props();
    const grouped = $derived(page.layoutCode === 'default_3x3_color_grouping');
    const families = $derived(
        grouped ? offerFamilies(catalog.visibleOffers, 'furniture') : [],
    );
    const selected = $derived(
        families.find(family =>
            family.variants.some(v => v.offer === catalog.activeOffer),
        ),
    );
    const isEmpty = $derived(
        page.offers.length === 0 || catalog.visibleOffers.length === 0,
    );
</script>

<CatalogDefaultLayout busy={catalog.isBusy}>
    {#snippet preview()}
        <CatalogProductPreview />
        {#if !catalog.activeOffer}
            <div
                class="pointer-events-none absolute top-5 left-[109px] h-[73px] w-[142px]"
            >
                <CatalogSpecialInfo {page} />
            </div>
        {/if}
    {/snippet}
    {#snippet offers()}
        {#if isEmpty}
            <span class="block p-2 text-[11px] text-[#666]">
                {catalog.pageFilter.text.length
                    ? i18n.t('catalog.search.noresults', 'Nothing matches that search.')
                    : i18n.t('catalog.page.empty', 'This page has nothing for sale.')}
            </span>
        {:else if grouped}
            <div class="flex h-full">
                <div
                    class={selected && selected.variants.length > 1
                        ? 'w-1/2'
                        : 'w-full'}
                >
                    <CatalogOfferGrid
                        offers={families.map(family =>
                            family === selected && catalog.activeOffer
                                ? catalog.activeOffer
                                : family.first,
                        )}
                    />
                </div>
                {#if selected && selected.variants.length > 1}
                    <div class="w-1/2"><CatalogVariantPicker family={selected} /></div>
                {/if}
            </div>
        {:else}
            <CatalogOfferGrid />
        {/if}
    {/snippet}
    {#snippet purchase()}
        <CatalogPurchase />
    {/snippet}
</CatalogDefaultLayout>
