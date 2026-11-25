<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';

    import type { CatalogPurchase } from '../catalog.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import { clubDuration, isClubOffer } from '../layouts/clubOffer';
    import {
        catalogCurrencyIcon,
        catalogCurrencyKey,
        catalogOfferPrices,
    } from '../catalogPrice';

    /*
     * `catalog.purchase_confirmation` — the last stop before the credits leave. It reads
     * the frozen purchase record rather than the live selection: clicking another tile
     * while this is open must not change what gets bought.
     */
    type Props = {
        purchase: CatalogPurchase;
    };

    const { purchase }: Props = $props();

    const prices = $derived(catalogOfferPrices(purchase.offer, purchase.quantity));

    const confirmLabel = $derived(
        catalog.isPurchasePending
            ? i18n.t('generic.wait', 'Please wait...')
            : purchase.offer.isRentOffer
              ? i18n.t('catalog.purchase_confirmation.rent', 'Rent')
              : i18n.t('catalog.purchase_confirmation.buy', 'Buy'),
    );
</script>

<ModalDialog
    title={i18n.t('catalog.purchase_confirmation.title', 'Confirm purchase')}
    busy={catalog.isPurchasePending}
    width={300}
    onclose={() => catalog.closePurchase()}
>
    <div class="product">
        <span class="artwork">
            <CatalogProductIcon product={purchase.offer.product} size={50} />
        </span>

        <div class="details">
            <span class="name">
                {purchase.quantity > 1 ? `${purchase.quantity}x ` : ''}{isClubOffer(
                    purchase.offer,
                )
                    ? `Habbo Club · ${clubDuration(purchase.offer.product.productCount)}`
                    : purchase.offer.name}
            </span>

            <span class="cost">
                <span class="cost-label">
                    {i18n.t('catalog.purchase.confirmation.dialog.cost', 'Cost:')}
                </span>
                {#each prices as price, index (catalogCurrencyKey(price.currency))}
                    <span class="price">
                        {#if index > 0}<span class="plus">+</span>{/if}
                        <CatalogText
                            text={String(price.amount)}
                            textStyle="u_bold"
                            color="#ffffff"
                        />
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
    </div>

    {#snippet actions()}
        <button
            type="button"
            class="nitro-button"
            disabled={catalog.isPurchasePending}
            onclick={() => catalog.closePurchase()}
        >
            {i18n.t('catalog.purchase_confirmation.cancel', 'Cancel')}
        </button>
        <button
            type="button"
            class="nitro-button nitro-button-primary"
            disabled={catalog.isPurchasePending}
            onclick={() => catalog.confirmPurchase()}
        >
            <CatalogText
                text={confirmLabel}
                textStyle="u_bold"
                center
                color="#ffffff"
            />
        </button>
    {/snippet}
</ModalDialog>

<style>
    .product {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .artwork {
        display: grid;
        width: 72px;
        height: 72px;
        flex: 0 0 auto;
        place-items: center;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.3);
    }

    .details {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 6px;
    }

    .name {
        font-size: 13px;
        font-weight: 700;
    }

    .cost {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
    }

    .cost-label {
        color: rgb(255 255 255 / 0.6);
    }

    .price {
        display: flex;
        align-items: center;
        gap: 2px;
    }

    .plus {
        font-size: 13px;
        font-weight: 700;
    }
</style>
