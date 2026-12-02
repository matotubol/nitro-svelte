<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import ModalDialog from '#base/ui/windows/ModalDialog.svelte';
    import { catalog, type CatalogPurchase } from '../catalog.state.svelte';
    import { isClubOffer } from '../layouts/clubOffer';
    import CatalogOfferArtwork from './CatalogOfferArtwork.svelte';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';
    import CatalogText from './CatalogText.svelte';

    const { purchase }: { purchase: CatalogPurchase } = $props();
    const offer = $derived(purchase.offer);
    const confirmLabel = $derived(
        catalog.isPurchasePending
            ? i18n.t('generic.wait')
            : offer.isRentOffer
              ? i18n.t('catalog.purchase_confirmation.rent')
              : i18n.t('catalog.purchase_confirmation.buy'),
    );
</script>

<ModalDialog
    title={i18n.t('catalog.purchase_confirmation.title')}
    variant={3}
    width={325}
    contentInsets={{ top: 33, horizontal: 1, bottom: 10 }}
    busy={catalog.isPurchasePending}
    onclose={() => catalog.closePurchase()}
    draggable
>
    <div
        class="grid min-h-[171px] grid-cols-[126px_minmax(0,1fr)] items-start gap-[7px] px-[10px] pt-2"
    >
        <Border
            variant={0}
            tint="#f1f1f1"
            class="mt-1 grid h-[152px] place-items-center overflow-hidden p-1"
        >
            <div class="grid size-full min-h-0 min-w-0 place-items-center">
                <CatalogOfferArtwork {offer} preview />
            </div>
        </Border>
        <div class="flex min-w-0 flex-col gap-[7px]">
            <CatalogText
                text={isClubOffer(offer)
                    ? i18n.t('catalog.vip.buy.confirm.subscription.months', undefined, {
                          NUM_MONTHS: String(offer.product.productCount),
                      })
                    : offer.name}
                textStyle="u_bold"
                size={14}
                color="#000000"
                wrap="font"
            />
            {#if purchase.guildName}<CatalogText
                    text={purchase.guildName}
                    textStyle="u_regular"
                    wrap={12}
                />{/if}
            {#if purchase.quantity > 1}
                <CatalogText
                    text={'X ' + purchase.quantity}
                    textStyle="u_bold"
                    size={14}
                    color="#000000"
                />
            {/if}
            <div class="flex flex-wrap items-center gap-1">
                <CatalogText
                    text={i18n.t('catalog.purchase.confirmation.dialog.cost')}
                    size={14}
                    color="#000000"
                />
                <CatalogOfferPrice {offer} quantity={purchase.quantity} preview />
            </div>
        </div>
    </div>
    {#if catalog.isPurchasePending && offer.product.isUnique}
        <Border
            variant={4}
            tint="#ebf9fc"
            class="mx-[9px] mt-[10px] flex min-h-[49px] items-center justify-between gap-2 px-[10px]"
        >
            <CatalogText
                text={i18n.t('catalog.purchase.confirmation.dialog.raffling')}
                wrap="font"
            />
            <img
                src="/assets/flash/inventory/unique_item_large_tile_upright.png"
                alt=""
            />
        </Border>
    {/if}
    <div class="mt-[10px] flex items-center justify-between px-[13px]">
        <Button
            variant={3}
            class="h-[27px] w-[110px]"
            disabled={catalog.isPurchasePending}
            onclick={() => catalog.closePurchase()}
        >
            <CatalogText
                text={i18n.t('catalog.purchase_confirmation.cancel')}
                textStyle="button_shiny_regular"
                center
            />
        </Button>
        <Button
            family="buttonThick"
            variant={5}
            tint="#00aa00"
            class="h-[27px] w-[110px]"
            disabled={catalog.isPurchasePending}
            onclick={() => catalog.confirmPurchase()}
        >
            <CatalogText
                text={confirmLabel}
                textStyle="button_shiny_bold"
                center
                color="#ffffff"
            />
        </Button>
    </div>
</ModalDialog>
