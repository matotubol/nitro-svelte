<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';

    import { catalog } from '../catalog.state.svelte';
    import { user } from '#base/features/user/api';
    import { figureData } from '#base/runtime/assets/figureData.state.svelte';
    import ProductRoomPreview from '#base/ui/room/ProductRoomPreview.svelte';
    import { catalogPreviewContent } from '../catalogPreview';
    import CatalogPageInfo from './CatalogPageInfo.svelte';

    // PageLocalization maps image[1] to teaser art and text[1] to page description.
    const offer = $derived(catalog.activeOffer);
    const content = $derived(
        offer && offer.products.length === 1
            ? catalogPreviewContent(
                  offer.product,
                  user.figure,
                  user.gender,
                  figureData.data,
              )
            : undefined,
    );

    const products = $derived(
        offer?.products.map(product => ({
            key: `${product.productType}:${product.classId}:${product.extraParam}`,
            product,
            iconUrl: furnitureIconUrl(
                product.productType,
                product.classId,
                product.extraParam,
                product.furnitureData,
            ),
        })) ?? [],
    );
</script>

<div class="relative h-full w-full overflow-hidden">
    <!-- Keep this room/canvas mounted across selection and compatible page changes. -->
    <div
        class="absolute inset-0 bg-black"
        class:invisible={!content}
        aria-hidden={!content}
    >
        <ProductRoomPreview {content} label={offer?.name ?? ''} />
    </div>
    {#if offer}
        <div
            class="pointer-events-none relative flex h-full w-full flex-col items-center justify-center gap-1.5 p-1.5 text-white"
        >
            {#if !content}
                <div
                    class="flex min-h-0 flex-1 flex-wrap items-center justify-center gap-2"
                >
                    {#each products as entry (entry.key)}
                        <span class="relative grid place-items-center">
                            {#if entry.iconUrl}
                                <img
                                    class="max-h-24 max-w-24 [image-rendering:pixelated]"
                                    src={entry.iconUrl}
                                    alt={entry.product.name}
                                />
                            {/if}
                            {#if entry.product.productCount > 1}
                                <span
                                    class="absolute -right-1 -bottom-1 rounded bg-black/65 px-1 text-[10px] font-bold"
                                    >{entry.product.productCount}x</span
                                >
                            {/if}
                        </span>
                    {/each}
                </div>
            {/if}
            <span class="absolute top-[12px] left-[5px] max-w-[280px] text-xs font-bold"
                >{offer.name}</span
            >
            {#if offer.product.isUnique}
                <span class="shrink-0 text-[10px] text-amber-400">
                    {i18n.t('catalog.limited_edition_left', 'Limited edition')}
                    {offer.product.uniqueLeft}/{offer.product.uniqueSize}
                </span>
            {/if}
        </div>
    {:else}
        <CatalogPageInfo />
    {/if}
</div>
