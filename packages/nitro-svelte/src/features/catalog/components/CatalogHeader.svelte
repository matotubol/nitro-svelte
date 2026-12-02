<script lang="ts">
    import { uiImageRendering } from '#base/lib/displayDensity';
    import { config } from '#base/runtime/config/config.state.svelte';

    import CatalogText from './CatalogText.svelte';
    import { pageText, pageImage } from '../layouts/pageLocalization';
    import { catalog } from '../catalog.state.svelte';

    /*
     * `catalog_header_*` — the banner above the page. Both the art and the icon are
     * named by the hotel, so both are template urls that simply do not render when the
     * hotel has not configured them; a shop with no artwork is still a working shop.
     */
    const DEFAULT_HEADER_IMAGE = 'catalog_header_roombuilder';

    const node = $derived(catalog.contentNode);

    const headerImageUrl = $derived.by(() => {
        const template = config.getString('asset.urls.catalog');

        if (!template) return undefined;

        const name = pageImage(catalog.activePage, 'catalog.header.image') ?? '';

        return template.replace('%name%', name.length ? name : DEFAULT_HEADER_IMAGE);
    });

    const iconUrl = $derived.by(() => {
        const template = config.getString('catalog.icons.url');

        if (!template || !node) return undefined;

        return template.replace('%name%', String(node.iconId));
    });

    const description = $derived(
        pageText(catalog.activePage, 'catalog.header.description') ?? '',
    );
</script>

<div class="relative h-full w-full overflow-hidden bg-[#376275]">
    <div class="absolute inset-0.5 bg-[#0e3f52]"></div>
    {#if headerImageUrl}
        <img
            class="pixel-art pointer-events-none absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 scale-200 opacity-10 grayscale"
            style:--ui-image-rendering={uiImageRendering(2)}
            src={headerImageUrl}
            alt=""
        />
    {/if}
    {#if iconUrl}
        <div
            class="absolute top-[30px] left-6 grid h-[35px] w-10 place-items-center overflow-hidden"
        >
            <img
                class="pixel-art max-w-none scale-200"
                style:--ui-image-rendering={uiImageRendering(2)}
                src={iconUrl}
                alt=""
            />
        </div>
    {/if}
    <div class="absolute top-[11px] right-2 left-20 text-white">
        <CatalogText
            text={node?.title ?? ''}
            textStyle="u_headline_big"
            color="#ffffff"
            wrap={24}
        />
    </div>
    {#if description.length}
        <div
            class="absolute top-[34px] left-20 w-[475px] text-[11px] leading-[17px] text-white"
        >
            <CatalogText rich wrap={17} text={description} color="#ffffff" />
        </div>
    {/if}
</div>
