<script lang="ts">
    import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Tooltip from '#base/ui/overlays/Tooltip.svelte';

    import { catalog } from '../catalog.state.svelte';
    import type { CatalogOffer } from '../catalogOffer';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';

    const { offer }: { offer: CatalogOffer } = $props();
    const isSelected = $derived(catalog.activeOffer?.offerId === offer.offerId);
    const iconUrl = $derived(
        furnitureIconUrl(
            offer.product.productType,
            offer.product.classId,
            offer.product.extraParam,
            offer.product.furnitureData,
        ),
    );
</script>

{#snippet content()}
    <span
        class={[
            'relative grid size-8 shrink-0 place-items-center overflow-hidden',
            offer.isSoldOut && 'opacity-55 grayscale',
        ]}
    >
        {#if iconUrl}
            <img class="pixel-art" src={iconUrl} alt="" />
        {/if}
    </span>
    {#if offer.product.productCount > 1}
        <span class="absolute top-px left-0.5 text-[9px] font-bold text-black">
            {offer.product.productCount}x
        </span>
    {/if}
    <CatalogOfferPrice {offer} />
{/snippet}

<Tooltip text={offer.name}>
    <button
        type="button"
        class="relative block w-full cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[#63c5e9]"
        aria-label={offer.name}
        aria-pressed={isSelected}
        onclick={() => catalog.selectOffer(offer)}
    >
        {#if isSelected}
            <Border variant={3} tint="#63c5e9" class="w-full p-0.5">
                <Border variant={3} class="flex w-full flex-col items-center gap-[3px] py-[3px]">
                    {@render content()}
                </Border>
            </Border>
        {:else}
            <span class="block w-full p-0.5">
                <span class="flex w-full flex-col items-center gap-[3px] py-[3px]">
                    {@render content()}
                </span>
            </span>
        {/if}
    </button>
</Tooltip>
