<script lang="ts">
    import { user } from '#base/features/user/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { catalog } from '../catalog.state.svelte';
    import type { CatalogOffer } from '../catalogOffer';
    import { catalogClubLayout } from '../layouts/catalogClubLayout.generated';
    import { clubDuration } from '../layouts/clubOffer';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';
    import CatalogText from './CatalogText.svelte';

    const { offer }: { offer: CatalogOffer } = $props();
    const { row } = catalogClubLayout;
    const duration = $derived(clubDuration(offer.product.productCount));
</script>

<li style:width={row.width + 'px'} style:height={row.height + 'px'}>
    <Border variant={2} tint="#969696" class="h-full overflow-hidden">
        <div style={regionStyle(row, row.fill)}>
            <Border variant={2} tint="#dfdfdf" class="h-full" />
        </div>
        <div style={regionStyle(row, row.header)}>
            <Border variant={2} tint="#969696" class="h-full" />
        </div>
        <img
            data-offer-icon={offer.offerId}
            style={regionStyle(row, row.badge)}
            src="/assets/flash/catalog/vip_icon_medium.png"
            alt=""
        />
        <div class="flex items-center pt-0.5" style={regionStyle(row, row.title)}>
            <CatalogText text={duration} textStyle="u_bold" size={14} color="#ffffff" />
        </div>
        <div class="flex items-start pt-px" style={regionStyle(row, row.price)}>
            {#if offer.priceInCredits || offer.priceInActivityPoints || offer.priceInSilver}
                <CatalogOfferPrice {offer} preview />
            {:else}
                <CatalogText
                    text={i18n.t('catalog.hc.free', 'Free')}
                    textStyle="u_bold"
                />
            {/if}
        </div>
        <Button
            family="buttonThick"
            variant={5}
            tint="#00aa00"
            style={regionStyle(row, row.buy)}
            aria-label={i18n.t('catalog.hc.buy_duration', 'Buy %duration%', {
                duration,
            })}
            disabled={catalog.isBusy ||
                catalog.purchasePendingWithoutDialog ||
                user.info.accountSafetyLocked}
            onclick={() => catalog.openPurchase(offer)}
        >
            <CatalogText
                text={i18n.t('catalog.club.button.buy', 'Buy')}
                textStyle="button_shiny_bold"
                center
                color="#ffffff"
            />
        </Button>
    </Border>
</li>
