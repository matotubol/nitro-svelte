<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import CatalogText from '../components/CatalogText.svelte';
    import CatalogProductIcon from '../components/CatalogProductIcon.svelte';
    import CatalogOfferPrice from '../components/CatalogOfferPrice.svelte';
    import type { CatalogLayoutProps } from './catalogPageRenderer';
    const { page }: CatalogLayoutProps = $props();
</script>

{#if page.offers.length}
    <ul class="h-full overflow-y-auto">
        {#each page.offers as offer (offer.offerId)}
            <li class="flex items-center gap-2 border-b border-black/15 p-1">
                <span class="grid size-10 place-items-center"
                    ><CatalogProductIcon product={offer.product} /></span
                >
                <CatalogText text={offer.name} textStyle="u_bold" />
                <span class="ml-auto"><CatalogOfferPrice {offer} /></span>
            </li>
        {/each}
    </ul>
{:else}
    <p class="p-3">
        <CatalogText
            text={i18n.t(
                'catalog.history.empty',
                'No purchase history was supplied by the hotel.',
            )}
            wrap={15}
        />
    </p>
{/if}
