<script lang="ts">
    import type { CatalogOffer } from '../catalogOffer';
    import {
        catalogCurrencyIcon,
        catalogCurrencyKey,
        catalogOfferPrices,
    } from '../catalogPrice';

    const { offer }: { offer: CatalogOffer } = $props();
    const prices = $derived(catalogOfferPrices(offer));
</script>

{#if prices.length}
    <span
        class="flex w-full flex-col gap-0.5 px-1 text-[10px] leading-3 font-bold text-black"
    >
        {#each prices as price, index (catalogCurrencyKey(price.currency))}
            <span class="flex h-3 items-center justify-end gap-0.5">
                {#if index > 0}<span>+</span>{/if}
                <span>{price.amount}</span>
                <span
                    class="habbo-icon {catalogCurrencyIcon(price.currency)}"
                    aria-hidden="true"
                ></span>
            </span>
        {/each}
    </span>
{/if}
