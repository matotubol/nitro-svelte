<script lang="ts">
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import type { CatalogOffer } from '../catalogOffer';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';
    import CatalogText from './CatalogText.svelte';

    const { offer, onRoom = false }: { offer: CatalogOffer; onRoom?: boolean } =
        $props();
    const productData = $derived(furniData.getProductData(offer.localizationId));
    const ink = $derived(onRoom ? '#ffffff' : '#000000');
    const description = $derived(
        productData?.description || offer.product.furnitureData?.description,
    );
</script>

<div class="pointer-events-none absolute inset-0">
    <div class="absolute top-1 left-[5px] w-[280px]">
        <CatalogText
            text={productData?.name || offer.name}
            textStyle="u_bold"
            color={ink}
            truncate
        />
        {#if description}
            <CatalogText
                text={description}
                textStyle="u_italic"
                size={10}
                color={ink}
                wrap={13}
            />
        {/if}
    </div>
    {#if offer.priceInCredits || offer.priceInActivityPoints || offer.priceInSilver}
        <div class="absolute right-[6px] bottom-[6px]">
            <Border
                variant={6}
                tint={offer.priceInCredits &&
                !offer.priceInActivityPoints &&
                !offer.priceInSilver
                    ? '#e4c47d'
                    : undefined}
                class="flex h-[29px] min-w-[54px] items-center justify-center"
            >
                <CatalogOfferPrice {offer} preview />
            </Border>
        </div>
    {/if}
</div>
