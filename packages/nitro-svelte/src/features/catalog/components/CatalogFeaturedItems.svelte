<script lang="ts">
    import {
        CatalogFrontPageItemType,
        type ICatalogFrontPageItem,
    } from '@nitrodevco/nitro-api';
    import CatalogText from './CatalogText.svelte';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    const { items }: { items: readonly ICatalogFrontPageItem[] } = $props();

    function open(item: ICatalogFrontPageItem) {
        if (catalog.isBusy) return;
        if (item.type === CatalogFrontPageItemType.ProductOffer)
            catalog.openPageByOfferId(item.value);
        if (item.type === CatalogFrontPageItemType.Page) {
            const name =
                item.value === 'room_bundles_mobile'
                    ? 'room_bundles'
                    : item.value === 'mobile_subscriptions'
                      ? 'hc_membership'
                      : item.value;
            catalog.openPageByName(name);
        }
    }
</script>

{#if items.length}
    <div
        class="grid h-full grid-cols-[184px_1fr] grid-rows-[126px_126px_126px_1fr] gap-[6px]"
    >
        {#each items.slice(0, 4) as item, index (index)}
            <button
                type="button"
                class="relative overflow-hidden rounded border border-black/25 text-left first:row-span-4"
                disabled={catalog.isBusy || item.type === CatalogFrontPageItemType.Iap}
                onclick={() => open(item)}
            >
                {#if item.itemPromoImage && config.getString('image.library.url')}
                    <img
                        class="absolute inset-0 size-full object-cover [image-rendering:auto]"
                        src={config.getString('image.library.url') +
                            item.itemPromoImage}
                        alt=""
                    />
                {/if}
                <strong
                    class="absolute top-1 left-1 rounded bg-black/65 px-1 text-white"
                    ><CatalogText
                        text={item.itemName}
                        textStyle="u_headline_medium"
                        color="#ffffff"
                    /></strong
                >
            </button>
        {/each}
    </div>
{:else}
    <p class="p-3 text-xs">
        {i18n.t('catalog.featured.empty', 'There are no featured items.')}
    </p>
{/if}
