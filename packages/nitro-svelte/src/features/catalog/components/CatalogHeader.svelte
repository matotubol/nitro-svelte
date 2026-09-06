<script lang="ts">
    import { config } from '#base/core/config.state.svelte';

    import { catalog } from '../catalog.state.svelte';

    /*
     * `catalog_header_*` — the banner above the page. Both the art and the icon are
     * named by the hotel, so both are template urls that simply do not render when the
     * hotel has not configured them; a shop with no artwork is still a working shop.
     */
    const DEFAULT_HEADER_IMAGE = 'catalog_header_roombuilder';

    const node = $derived(catalog.activeNode);

    const headerImageUrl = $derived.by(() => {
        const template = config.getString('asset.urls.catalog');

        if (!template) return undefined;

        const name = catalog.activePage?.imageDatas[0] ?? '';

        return template.replace('%name%', name.length ? name : DEFAULT_HEADER_IMAGE);
    });

    const iconUrl = $derived.by(() => {
        const template = config.getString('catalog.icons.url');

        if (!template || !node) return undefined;

        return template.replace('%name%', String(node.iconId));
    });

    const description = $derived(catalog.activePage?.textDatas[0] ?? '');
</script>

<div
    class="relative h-full w-full overflow-hidden bg-[#376275]"
>
    <div class="absolute inset-0.5 bg-[#0e3f52]"></div>
    {#if headerImageUrl}
        <img
            class="pointer-events-none absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 scale-200 opacity-10 grayscale [image-rendering:pixelated]"
            src={headerImageUrl}
            alt=""
        />
    {/if}
    {#if iconUrl}
        <div class="absolute top-[30px] left-6 grid h-[35px] w-10 place-items-center overflow-hidden">
            <img
                class="pixel-art max-w-none scale-200"
                src={iconUrl}
                alt=""
            />
        </div>
    {/if}
    <span class="absolute top-[11px] left-20 text-[20px] font-bold text-white">
        {node?.title ?? ''}
    </span>
    {#if description.length}
        <span class="absolute top-[34px] left-20 w-[475px] text-[11px] leading-[17px] text-white">
            {description}
        </span>
    {/if}
</div>
