<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { user } from '#base/features/user/api';

    import { catalog } from '../catalog.state.svelte';
    import {
        catalogCurrencyIcon,
        catalogCurrencyKey,
        catalogOfferPrices,
    } from '../catalogPrice';
    import { canPurchaseCatalogOffer } from '../layouts/purchasePolicy';
    import CatalogQuantitySpinner from './CatalogQuantitySpinner.svelte';
    const { compact = false }: { compact?: boolean } = $props();

    /*
     * The bar under the grid: what the selection costs and the two ways to buy it. The
     * quantity spinner and the running total only exist for bundles — the server decides
     * which offers may be multiplied, and a spinner on the rest would lie.
     */
    const offer = $derived(catalog.activeOffer);
    const canBuy = $derived(
        !!offer &&
            !!catalog.activePage &&
            canPurchaseCatalogOffer(catalog.activePage.layoutCode, offer),
    );
    const sold = $derived(
        offer?.isSoldOut || catalog.activePage?.layoutCode === 'sold_ltd_items',
    );
    const prices = $derived(offer ? catalogOfferPrices(offer, catalog.quantity) : []);

    const buyLabel = $derived(
        offer?.isRentOffer
            ? i18n.t('catalog.purchase_confirmation.rent', 'Rent')
            : i18n.t('catalog.purchase_confirmation.buy', 'Buy'),
    );
</script>

{#if offer}
    <div
        class="flex h-full w-full gap-1 px-1.5 text-[#333]"
        class:flex-col={!compact}
        class:items-center={compact}
    >
        <div class="flex min-w-0 items-center justify-between gap-2">
            {#if offer.bundlePurchaseAllowed && canBuy}
                <CatalogQuantitySpinner />
            {/if}

            <span class="ml-auto flex items-center gap-1">
                {#each prices as price, index (catalogCurrencyKey(price.currency))}
                    <span class="flex items-center gap-0.5">
                        {#if index > 0}<CatalogText text="+" textStyle="u_bold" />{/if}
                        <CatalogText text={String(price.amount)} textStyle="u_bold" />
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
        <div class="flex min-h-0 flex-1 items-center justify-end gap-1">
            <Button
                type="button"
                family="buttonThick"
                variant={3}
                tint="#00aa00"
                class={`h-6 text-xs font-bold text-white ${compact ? 'w-full' : 'w-1/2'}`}
                disabled={catalog.isBusy ||
                    catalog.isPurchasePending ||
                    !canBuy ||
                    user.info.accountSafetyLocked}
                onclick={() => catalog.openPurchase()}
            >
                <CatalogText
                    text={sold
                        ? i18n.t('catalog.limited.sold_out', 'Sold out')
                        : !canBuy
                          ? i18n.t('catalog.purchase.unavailable', 'Unavailable')
                          : buyLabel}
                    textStyle="u_bold"
                    center
                    color="#ffffff"
                />
            </Button>
        </div>
    </div>
{:else}
    <div class="flex h-full items-end">
        <Border
            variant={6}
            blend={0.5}
            class="flex h-[30px] w-full items-center justify-center px-1.5 text-[11px] text-[#666]"
        >
            <span
                ><CatalogText
                    text={i18n.t(
                        'catalog.purchase.select.info',
                        'Select an item to buy it',
                    )}
                    textStyle="u_headline_small"
                    color="#666666"
                /></span
            >
        </Border>
    </div>
{/if}
