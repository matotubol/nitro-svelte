<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';

    import { catalog } from '../catalog.state.svelte';

    /*
     * What the selected offer actually contains: every product in it at full size, with
     * its count, plus the limited-edition run when there is one. A bundle's contents are
     * exactly what a 36px grid tile cannot show.
     *
     * The flash client draws this pane as a live 7x7 preview room. nitro-renderer's
     * PreviewerService is the port of that machinery and is not wired to a view yet;
     * when it is, it replaces the artwork block below, not this component's job.
     */
    const offer = $derived(catalog.activeOffer);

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

{#if offer}
    <div class="preview">
        <div class="artwork">
            {#each products as entry (entry.key)}
                <span class="product" class:single={products.length === 1}>
                    {#if entry.iconUrl}
                        <img src={entry.iconUrl} alt={entry.product.name} />
                    {/if}
                    {#if entry.product.productCount > 1}
                        <span class="count">{entry.product.productCount}x</span>
                    {/if}
                </span>
            {/each}
        </div>

        <span class="name">{offer.name}</span>

        {#if offer.product.isUnique}
            <span class="unique">
                {i18n.t('catalog.limited_edition_left', 'Limited edition')}
                {offer.product.uniqueLeft}/{offer.product.uniqueSize}
            </span>
        {/if}
    </div>
{:else}
    <div class="empty">
        <span
            >{i18n.t(
                'catalog.purchase.select.info',
                'Select an item to see it here',
            )}</span
        >
    </div>
{/if}

<style>
    .preview,
    .empty {
        display: flex;
        width: 100%;
        height: 100%;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 6px;
        padding: 6px;
    }

    .empty {
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
        text-align: center;
    }

    .artwork {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px;
    }

    .product {
        position: relative;
        display: grid;
        place-items: center;
    }

    .product img {
        max-width: 96px;
        max-height: 96px;
        image-rendering: pixelated;
    }

    /* a single product gets the whole pane; a bundle shares it and stays smaller */
    .product.single img {
        max-width: 128px;
        max-height: 128px;
        transform: scale(1.5);
        transform-origin: center;
    }

    .count {
        position: absolute;
        right: -4px;
        bottom: -4px;
        padding: 0 3px;
        border-radius: 3px;
        background: rgb(0 0 0 / 0.65);
        color: #ffffff;
        font-size: 10px;
        font-weight: 700;
    }

    .name {
        flex: 0 0 auto;
        max-width: 100%;
        overflow: hidden;
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        text-align: center;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .unique {
        flex: 0 0 auto;
        color: #ffb11b;
        font-size: 10px;
    }
</style>
