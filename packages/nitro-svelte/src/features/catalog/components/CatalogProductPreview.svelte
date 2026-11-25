<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    import CatalogPreviewDetails from './CatalogPreviewDetails.svelte';
    import AvatarImage from '#base/ui/avatar/AvatarImage.svelte';
    import { AvatarGenderType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';

    import { catalog } from '../catalog.state.svelte';
    import { user } from '#base/features/user/api';
    import { figureData } from '#base/runtime/assets/figureData.state.svelte';
    import ProductRoomPreview from '#base/ui/room/ProductRoomPreview.svelte';
    import { catalogPreviewContent } from '../catalogPreview';
    import CatalogPageInfo from './CatalogPageInfo.svelte';

    import type { IObjectData } from '@nitrodevco/nitro-api';
    const { objectData }: { objectData?: IObjectData } = $props();

    // PageLocalization maps image[1] to teaser art and text[1] to page description.
    const offer = $derived(catalog.activeOffer);
    const content = $derived(
        offer && offer.products.length === 1
            ? catalogPreviewContent(
                  offer.product,
                  user.figure,
                  user.gender,
                  figureData.data,
                  objectData,
              )
            : undefined,
    );
</script>

<div class="relative h-full w-full overflow-hidden">
    {#if offer?.product.productType === FurnitureTypeEnum.Robot && offer.products.length === 1}
        <div class="grid size-full place-items-center">
            {#if offer.product.extraParam}<AvatarImage
                    figure={offer.product.extraParam}
                    gender={AvatarGenderType.Male}
                    direction={4}
                    offsetY={0}
                />{/if}
        </div>
        <CatalogPreviewDetails {offer} />
    {:else}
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
                class="pointer-events-none relative flex h-full w-full flex-col items-center justify-center gap-1.5 p-1.5"
                class:text-white={!!content}
            >
                {#if !content}
                    <div
                        class="flex min-h-0 flex-1 flex-wrap items-center justify-center gap-2"
                    >
                        {#each offer.products as product, index (index)}
                            <span class="relative grid place-items-center">
                                <CatalogProductIcon {product} size={50} />
                                {#if product.productCount > 1}
                                    <span
                                        class="absolute -right-1 -bottom-1 rounded bg-black/65 px-1 text-[10px] font-bold"
                                        ><CatalogText
                                            text={product.productCount + 'x'}
                                            textStyle="regular"
                                            color="#ffffff"
                                        /></span
                                    >
                                {/if}
                            </span>
                        {/each}
                    </div>
                {/if}
                {#if catalog.activePage?.layoutCode === 'badge_display'}
                    <CatalogPreviewDetails {offer} onRoom={!!content} />
                {:else}<span
                        class="absolute top-[12px] left-[5px] w-[280px] text-xs font-bold"
                        ><CatalogText
                            text={offer.name}
                            textStyle="u_bold"
                            color={content ? '#ffffff' : '#333333'}
                            truncate
                        /></span
                    >
                {/if}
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
    {/if}
</div>
