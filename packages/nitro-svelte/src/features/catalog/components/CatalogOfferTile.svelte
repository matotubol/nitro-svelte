<script lang="ts">
    import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';
    import Tooltip from '#base/ui/Tooltip.svelte';

    import { catalog } from '../catalog.state.svelte';
    import { catalogGridItemTemplate } from '../catalogGridItem';
    import type { CatalogOffer } from '../catalogOffer';
    import CatalogOfferPrice from './CatalogOfferPrice.svelte';

    /** `gridItem` — the artwork box never moves; the cell grows under it per price line. */
    type Props = {
        offer: CatalogOffer;
    };

    const { offer }: Props = $props();

    const template = $derived(catalogGridItemTemplate(offer));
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

<Tooltip text={offer.name}>
    <button
        type="button"
        class="tile"
        class:selected={isSelected}
        class:sold-out={offer.isSoldOut}
        style:width="{template.width}px"
        style:height="{template.height}px"
        aria-pressed={isSelected}
        onclick={() => catalog.selectOffer(offer)}
    >
        {#if isSelected}
            <span
                class="highlight"
                style:width="{template.width}px"
                style:height="{template.highlightHeight}px"
            ></span>
        {/if}

        <span
            class="artwork"
            style:left="{template.artworkLeft}px"
            style:top="{template.artworkTop}px"
            style:width="{template.artworkSize}px"
            style:height="{template.artworkSize}px"
        >
            {#if iconUrl}
                <img src={iconUrl} alt="" />
            {/if}
        </span>

        {#if offer.product.productCount > 1}
            <span class="count">{offer.product.productCount}x</span>
        {/if}

        <CatalogOfferPrice {offer} />
    </button>
</Tooltip>

<style>
    .tile {
        position: relative;
        padding: 0;
        border: 0;
        background: transparent;
        cursor: pointer;
        overflow: hidden;
    }

    .tile:hover .artwork {
        filter: brightness(1.15);
    }

    /* a limited edition with none left stays listed and stops looking buyable */
    .tile.sold-out .artwork {
        filter: grayscale(1);
        opacity: 0.55;
    }

    .highlight {
        position: absolute;
        top: 0;
        left: 0;
        border: 2px solid #63c5e9;
        border-radius: 3px;
        background: rgb(99 197 233 / 0.18);
        pointer-events: none;
    }

    .artwork {
        position: absolute;
        display: grid;
        place-items: center;
        overflow: hidden;
    }

    .artwork img {
        max-width: 100%;
        max-height: 100%;
        image-rendering: pixelated;
    }

    .count {
        position: absolute;
        top: 1px;
        left: 2px;
        color: #ffffff;
        font-size: 9px;
        font-weight: 700;
        text-shadow: 0 1px 0 rgb(0 0 0 / 0.8);
    }
</style>
