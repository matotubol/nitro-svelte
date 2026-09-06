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
    <div
        class="relative flex h-full w-full flex-col items-center justify-center gap-1.5 bg-black p-1.5 text-white"
    >
        <!-- Product icons remain the fallback until the renderer preview is connected. -->
        <div class="flex min-h-0 flex-1 flex-wrap items-center justify-center gap-2">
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
        <span class="absolute top-[22px] left-[5px] max-w-[175px] text-xs font-bold"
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
    <div
        class="flex h-full items-center justify-center bg-black p-1.5 text-center text-[11px] text-white/60"
    >
        {i18n.t('catalog.purchase.select.info', 'Select an item to see it here')}
    </div>
{/if}
