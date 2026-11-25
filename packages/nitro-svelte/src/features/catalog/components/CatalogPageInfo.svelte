<script lang="ts">
    import { config } from '#base/runtime/config/config.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { catalog } from '../catalog.state.svelte';
    import { pageText, pageImage } from '../layouts/pageLocalization';
    import CatalogText from './CatalogText.svelte';
    const teaser = $derived(pageImage(catalog.activePage, 'ctlg_teaserimg_1'));
    const teaserUrl = $derived(
        teaser
            ? config.getString('asset.urls.catalog')?.replace('%name%', teaser)
            : undefined,
    );
    const description = $derived(
        pageText(catalog.activePage, 'ctlg_description') ?? '',
    );
</script>

<div class="relative h-full overflow-hidden text-[11px] text-black">
    {#if teaserUrl}<img
            class="absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 [image-rendering:pixelated]"
            src={teaserUrl}
            alt=""
        />{/if}
    {#if description}<div
            class="relative mx-[10px] mt-[29px] max-w-[280px] whitespace-pre-line italic"
        >
            <CatalogText rich wrap={15} text={description} textStyle="u_italic" />
        </div>{/if}
    {#if catalog.isBusy}<span role="status" class="sr-only"
            >{i18n.t('generic.loading', 'Loading...')}</span
        >{/if}
</div>
