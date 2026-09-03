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
    class="header"
    style:background-image={headerImageUrl ? `url(${headerImageUrl})` : undefined}
>
    {#if iconUrl}
        <img class="icon" src={iconUrl} alt="" />
    {/if}

    <div class="copy">
        <span class="title">{node?.title ?? ''}</span>
        {#if description.length}
            <span class="description">{description}</span>
        {/if}
    </div>
</div>

<style>
    .header {
        position: relative;
        display: flex;
        height: 74px;
        flex: 0 0 auto;
        align-items: center;
        gap: 8px;
        padding: 0 10px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 4px;
        background-color: rgb(0 0 0 / 0.25);
        background-position: center;
        background-repeat: no-repeat;
        overflow: hidden;
    }

    .icon {
        flex: 0 0 auto;
        image-rendering: pixelated;
        transform: scale(2);
        transform-origin: center;
    }

    .copy {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 2px;
    }

    /* the art behind is arbitrary hotel imagery, so the copy carries its own contrast */
    .title {
        color: #ffffff;
        font-size: 15px;
        font-weight: 700;
        text-shadow: 0 1px 2px rgb(0 0 0 / 0.85);
    }

    .description {
        color: rgb(255 255 255 / 0.85);
        font-size: 11px;
        line-height: 14px;
        text-shadow: 0 1px 2px rgb(0 0 0 / 0.85);
    }
</style>
