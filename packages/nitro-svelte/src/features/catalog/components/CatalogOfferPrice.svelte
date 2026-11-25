<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import type { CatalogOffer } from '../catalogOffer';
    import {
        catalogCurrencyIcon,
        catalogCurrencyKey,
        catalogOfferPrices,
    } from '../catalogPrice';

    const { offer, preview = false }: { offer: CatalogOffer; preview?: boolean } =
        $props();
    const prices = $derived(catalogOfferPrices(offer));
</script>

{#if prices.length}
    <span
        class={[
            'flex gap-0.5 font-bold text-black',
            preview
                ? 'items-center px-0.5'
                : 'w-full flex-col px-1 text-[10px] leading-3',
        ]}
    >
        {#each prices as price, index (catalogCurrencyKey(price.currency))}
            <span class="flex items-center justify-end gap-0.5" class:h-3={!preview}>
                {#if index > 0}<CatalogText
                        text="+"
                        textStyle="u_bold"
                        color="#000000"
                    />{/if}
                <CatalogText
                    text={String(price.amount)}
                    textStyle="u_bold"
                    size={preview ? 14 : undefined}
                    color="#000000"
                />
                <span
                    class="habbo-icon {catalogCurrencyIcon(
                        price.currency,
                        preview ? 'big' : 'small',
                    )}"
                    aria-hidden="true"
                ></span>
            </span>
        {/each}
    </span>
{/if}
