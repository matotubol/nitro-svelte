<script lang="ts">
    import { ClubLevelEnum } from '@nitrodevco/nitro-api';
    import CatalogOfferArtwork from './CatalogOfferArtwork.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';

    import { catalog } from '../catalog.state.svelte';
    import type { CatalogOffer } from '../catalogOffer';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';

    const { offer }: { offer: CatalogOffer } = $props();
    const isSelected = $derived(catalog.activeOffer?.offerId === offer.offerId);
</script>

{#snippet content()}
    <span class="relative grid size-9 shrink-0 place-items-center overflow-hidden">
        {#if offer.product.isUnique}
            <img
                class="absolute inset-0 size-full"
                src="/assets/flash/inventory/unique_item_label_1.png"
                alt=""
            />
        {/if}
        <span
            class="relative grid size-full place-items-center"
            data-offer-icon={offer.offerId}
        >
            <CatalogOfferArtwork {offer} />
        </span>
        {#if offer.clubLevel > ClubLevelEnum.None}
            <span
                class="habbo-icon absolute top-0 right-0 {offer.clubLevel ===
                ClubLevelEnum.Vip
                    ? 'icon-vip-small'
                    : 'icon-club-small'}"
                aria-hidden="true"
            ></span>
        {/if}
        {#if offer.isSoldOut}
            <img
                class="absolute right-0 bottom-0"
                src="/assets/flash/catalog/unique_item_sold_out_tile.png"
                alt=""
            />
        {/if}
    </span>
    <CatalogOfferPrice {offer} />
{/snippet}

<button
    type="button"
    class="relative block w-full cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-[#63c5e9]"
    aria-label={offer.name}
    aria-pressed={isSelected}
    disabled={catalog.isBusy}
    onclick={() => catalog.selectOffer(offer)}
>
    {#if isSelected}
        <Border variant={3} tint="#63c5e9" class="w-full p-0.5">
            <Border
                variant={3}
                class="flex w-full flex-col items-center gap-[3px] py-[3px]"
            >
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
