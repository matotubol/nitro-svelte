<script lang="ts">
    import CatalogText from './CatalogText.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import CatalogProductIcon from './CatalogProductIcon.svelte';
    import CatalogPageInfo from './CatalogPageInfo.svelte';
    const offer = $derived(catalog.activeOffer);
</script>

{#if offer}
    <div class="flex h-full flex-col items-center justify-center gap-2">
        <CatalogProductIcon product={offer.product} size={64} />
        <CatalogText text={offer.name} textStyle="u_bold" />
        <CatalogText
            text={furniData.getProductData(offer.localizationId)?.description ?? ''}
            wrap={15}
        />
        <span class="text-xs"
            >{i18n.t(
                'catalog.song.preview.unavailable',
                'Track previews are unavailable on this hotel.',
            )}</span
        >
    </div>
{:else}<CatalogPageInfo />{/if}
