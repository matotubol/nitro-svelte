<script lang="ts">
    import { FurnitureTypeEnum, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
    import { renderFurnitureSnapshot } from '#base/runtime/stage/furnitureSnapshot';
    import { dealProductCount, type CatalogOffer } from '../catalogOffer';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    import CatalogText from './CatalogText.svelte';

    const { offer, preview = false }: { offer: CatalogOffer; preview?: boolean } =
        $props();
    const count = $derived(dealProductCount(offer));
    const product = $derived(offer.product);

    async function furniturePreview() {
        const data = product.furnitureData;
        if (!data || ['wallpaper', 'floor', 'landscape'].includes(data.className))
            return;
        return await renderFurnitureSnapshot({
            type: data.className,
            category:
                product.productType === FurnitureTypeEnum.Wall
                    ? RoomObjectCategoryEnum.Wall
                    : RoomObjectCategoryEnum.Floor,
            direction: 90,
            scale: 64,
            value: String(data.colorIndex),
        });
    }
    const snapshot = $derived(
        preview && count <= 1 && product.furnitureData ? furniturePreview() : undefined,
    );
</script>

{#snippet icon()}
    <CatalogProductIcon {product} size={preview ? 100 : 32} />
{/snippet}

{#if count > 1}
    <span class="relative block size-[30px]">
        <img
            src="/assets/flash/catalog/ctlg_pic_deal_icon_narrow.png"
            alt=""
            width="30"
            height="30"
        />
        <span class="absolute right-0 bottom-[2px] w-[17px]">
            <CatalogText
                text={String(count)}
                textStyle="bold"
                size={9}
                color="#cccc66"
                center
            />
        </span>
    </span>
{:else if snapshot}
    {#await snapshot}
        {@render icon()}
    {:then image}
        {#if image}<img
                class="pixel-art max-h-full max-w-full object-contain"
                src={image.url}
                alt=""
            />{:else}{@render icon()}{/if}
    {:catch}
        {@render icon()}
    {/await}
{:else}
    {@render icon()}
{/if}
{#if !preview && count <= 1 && product.productCount > 1}
    <span
        class="absolute right-px bottom-0.5 min-w-[17px] rounded-sm border border-black/40 bg-[#ff3300] px-0.5"
    >
        <CatalogText
            text={'x' + product.productCount}
            textStyle="regular"
            size={9}
            color="#cccc66"
            center
        />
    </span>
{/if}
