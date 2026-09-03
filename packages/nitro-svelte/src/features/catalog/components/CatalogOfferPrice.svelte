<script lang="ts">
    import {
        CATALOG_GRID_PRICE_LINE_HEIGHT,
        CATALOG_GRID_PRICE_TOP,
    } from '../catalogGridItem';
    import type { CatalogOffer } from '../catalogOffer';
    import {
        catalogCurrencyIcon,
        catalogCurrencyKey,
        catalogOfferPrices,
    } from '../catalogPrice';

    /*
     * The price lines stacked under a grid tile's artwork. One line per currency, in the
     * wire's order, joined by a `+` from the second line on — an offer priced in credits
     * AND diamonds costs both, it is not a choice.
     */
    type Props = {
        offer: CatalogOffer;
    };

    const { offer }: Props = $props();

    const prices = $derived(catalogOfferPrices(offer));
</script>

{#each prices as price, index (catalogCurrencyKey(price.currency))}
    <span
        class="line"
        style:top="{CATALOG_GRID_PRICE_TOP + index * CATALOG_GRID_PRICE_LINE_HEIGHT}px"
    >
        {#if index > 0}
            <span class="plus">+</span>
        {/if}
        <span class="amount">{price.amount}</span>
        <span
            class="habbo-icon {catalogCurrencyIcon(price.currency)}"
            aria-hidden="true"
        ></span>
    </span>
{/each}

<style>
    .line {
        position: absolute;
        right: 2px;
        display: flex;
        height: 15px;
        align-items: center;
        gap: 2px;
        pointer-events: none;
    }

    .amount,
    .plus {
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
        line-height: 1;
        text-shadow: 0 1px 0 rgb(0 0 0 / 0.8);
    }
</style>
