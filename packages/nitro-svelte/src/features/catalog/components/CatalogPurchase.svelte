<script lang="ts">
    import { user } from '#base/features/user/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { catalog } from '../catalog.state.svelte';
    import {
        canPurchaseCatalogOffer,
        canWrapCatalogGift,
    } from '../layouts/purchasePolicy';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';
    import CatalogQuantitySpinner from './CatalogQuantitySpinner.svelte';
    import CatalogText from './CatalogText.svelte';

    const { compact = false }: { compact?: boolean } = $props();
    const offer = $derived(catalog.activeOffer);
    const canBuy = $derived(
        !!offer &&
            !!catalog.activePage &&
            canPurchaseCatalogOffer(catalog.activePage.layoutCode, offer) &&
            (!catalog.guildLayout || !!catalog.selectedGuild),
    );
    const disabled = $derived(
        !canBuy ||
            catalog.isBusy ||
            catalog.purchasePendingWithoutDialog ||
            user.info.accountSafetyLocked,
    );
    const sold = $derived(
        offer?.isSoldOut || catalog.activePage?.layoutCode === 'sold_ltd_items',
    );
    const giftLabel = $derived(i18n.t('catalog.purchase_confirmation.gift'));

    const buyLabel = $derived(
        sold
            ? i18n.t('ltd.soldout')
            : !canBuy
              ? i18n.t('sold.ltd.not.available')
              : offer?.isRentOffer
                ? i18n.t('catalog.purchase_confirmation.rent')
                : i18n.t('catalog.purchase_confirmation.buy'),
    );
</script>

{#if offer}
    <div
        class="flex size-full justify-end"
        class:flex-col={!compact}
        class:items-center={compact}
    >
        <div class="flex h-[25px] min-w-0 items-center gap-1">
            {#if canBuy && offer.bundlePurchaseAllowed && catalog.activePage?.layoutCode !== 'guild_forum'}
                {#key offer}<CatalogQuantitySpinner {compact} />{/key}
            {/if}
            <div class="ml-auto flex min-w-0 items-center justify-end gap-1">
                {#if !compact}<CatalogText
                        text={i18n.t('catalog.bundlewidget.price')}
                        color="#666666"
                    />{/if}
                <CatalogOfferPrice
                    {offer}
                    quantity={catalog.quantity}
                    preview
                    small={compact}
                />
            </div>
        </div>
        <div
            class="flex h-[30px] min-w-0 items-center justify-end px-[5px]"
            class:gap-1={compact}
            class:gap-[10px]={!compact}
            class:flex-1={compact}
        >
            {#if canBuy && catalog.activePage?.layoutCode !== 'guild_forum' && !offer.isRentOffer}
                <Button
                    variant={3}
                    aria-label={giftLabel}
                    title={giftLabel}
                    class={compact ? 'h-6 min-w-0 flex-[2]' : 'h-6 min-w-0 flex-1'}
                    disabled={disabled || !canWrapCatalogGift(offer, catalog.quantity)}
                    onclick={() => catalog.openPurchase(offer, 'gift')}
                >
                    <CatalogText
                        text={compact
                            ? i18n.t('widget.furni.present.window.title_gift')
                            : giftLabel}
                        textStyle="button_shiny_regular"
                        center
                        truncate
                    />
                </Button>
            {/if}
            <Button
                family="containerButton"
                variant={3}
                tint="#00aa00"
                class={compact ? 'h-6 min-w-0 flex-1' : 'h-6 w-[calc(50%-5px)]'}
                {disabled}
                onclick={() => catalog.openPurchase()}
            >
                <CatalogText
                    text={buyLabel}
                    textStyle="u_bold"
                    center
                    truncate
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
            class="flex h-[30px] w-full items-center justify-center px-1.5"
        >
            <CatalogText
                text={i18n.t('catalog.purchase.select.info')}
                textStyle="u_headline_small"
                color="#666666"
            />
        </Border>
    </div>
{/if}
