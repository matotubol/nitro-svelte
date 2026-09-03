<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { user } from '#base/core/user/user.state.svelte';

    import { catalog } from '../catalog.state.svelte';
    import {
        catalogCurrencyIcon,
        catalogCurrencyKey,
        catalogOfferPrices,
    } from '../catalogPrice';
    import CatalogQuantitySpinner from './CatalogQuantitySpinner.svelte';

    /*
     * The bar under the grid: what the selection costs and the two ways to buy it. The
     * quantity spinner and the running total only exist for bundles — the server decides
     * which offers may be multiplied, and a spinner on the rest would lie.
     */
    const offer = $derived(catalog.activeOffer);
    const prices = $derived(offer ? catalogOfferPrices(offer, catalog.quantity) : []);

    const buyLabel = $derived(
        offer?.isRentOffer
            ? i18n.t('catalog.purchase_confirmation.rent', 'Rent')
            : i18n.t('catalog.purchase_confirmation.buy', 'Buy'),
    );
</script>

{#if offer}
    <div class="purchase">
        <div class="cost">
            {#if offer.bundlePurchaseAllowed}
                <CatalogQuantitySpinner />
            {/if}

            <span class="prices">
                {#each prices as price, index (catalogCurrencyKey(price.currency))}
                    <span class="price">
                        {#if index > 0}<span class="plus">+</span>{/if}
                        <span class="amount">{price.amount}</span>
                        <span
                            class="habbo-icon {catalogCurrencyIcon(
                                price.currency,
                                'big',
                            )}"
                            aria-hidden="true"
                        ></span>
                    </span>
                {/each}
            </span>
        </div>

        <!-- No gift button: gifting needs a recipient and a wrapping dialog of its own,
             and a Gift that silently buys for yourself is worse than none. It lands with
             PurchaseFromCatalogAsGiftComposer and that dialog, together. -->
        <div class="buttons">
            <button
                type="button"
                class="nitro-button nitro-button-primary"
                disabled={offer.isSoldOut || user.info.accountSafetyLocked}
                onclick={() => catalog.openPurchase()}
            >
                {offer.isSoldOut
                    ? i18n.t('catalog.limited.sold_out', 'Sold out')
                    : buyLabel}
            </button>
        </div>
    </div>
{:else}
    <div class="empty">
        <span>{i18n.t('catalog.purchase.select.info', 'Select an item to buy it')}</span
        >
    </div>
{/if}

<style>
    .purchase,
    .empty {
        display: flex;
        width: 100%;
        height: 100%;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 0 6px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
    }

    .empty {
        justify-content: center;
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
    }

    .cost {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 4px;
    }

    .prices {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .price {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .amount,
    .plus {
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
    }

    .buttons {
        display: flex;
        flex: 0 0 auto;
        gap: 4px;
    }
</style>
