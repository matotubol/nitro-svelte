<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import {
        renderPetSnapshot,
        petShampooPalette,
    } from '#base/runtime/stage/petSnapshot';
    import { catalog } from '../catalog.state.svelte';
    import {
        catalogHorseFigure,
        customizedPetFigure,
    } from '../layouts/petCustomization';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    const offer = $derived(catalog.activeOffer);
    const figure = $derived(
        offer?.product.furnitureData
            ? customizedPetFigure(offer.product.furnitureData, petShampooPalette)
            : offer
              ? undefined
              : catalogHorseFigure,
    );
    const snapshot = $derived(
        figure ? renderPetSnapshot(figure).catch(() => undefined) : undefined,
    );
</script>

<div class="relative grid h-full place-items-center">
    {#if snapshot}
        {#await snapshot then image}
            {#if image}<img class="pixel-art" src={image.url} alt={offer?.name ?? ''} />
            {:else if offer}<CatalogProductIcon product={offer.product} />{/if}
        {/await}
    {:else if offer}
        <CatalogProductIcon product={offer.product} />
    {/if}
    {#if offer}
        <div class="absolute top-2 left-2">
            <CatalogText text={offer.name} textStyle="u_bold" />
            <CatalogText
                text={offer.product.furnitureData?.description ?? ''}
                wrap={15}
            />
        </div>
    {/if}
</div>
