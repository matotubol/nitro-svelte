<script lang="ts">
    import { AvatarGenderType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
    import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';
    import type { CatalogProduct } from '../catalogOffer';
    const { product, size = 36 }: { product: CatalogProduct; size?: number } = $props();
    const url = $derived(
        product.furnitureData || product.productType === FurnitureTypeEnum.Effect
            ? furnitureIconUrl(
                  product.productType,
                  product.classId,
                  product.extraParam,
                  product.furnitureData,
              )
            : undefined,
    );
</script>

{#if product.productType === FurnitureTypeEnum.Badge}
    <BadgeImage code={product.extraParam} {size} />
{:else if product.productType === FurnitureTypeEnum.Robot && product.extraParam}
    <AvatarImage
        figure={product.extraParam}
        gender={AvatarGenderType.Male}
        headOnly
        direction={2}
        scale={0.5}
        offsetY={0}
    />
{:else if product.productType === FurnitureTypeEnum.HabboClub}
    <img class="pixel-art" src="/assets/flash/catalog/icon_hc.png" alt="Habbo Club" />
{:else if url}
    <img class="pixel-art max-h-full max-w-full object-contain" src={url} alt="" />
{:else}
    <span class="truncate text-[10px]">{product.name}</span>
{/if}
