<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { inventoryPages as layout } from '../layouts/inventoryPages.generated';
    const { loading, onretry }: { loading: boolean; onretry?: () => void } = $props();
    const empty = layout.empty;
    const list = empty.regions.itemlist_vertical2;
    const title = empty.regions['itemlist_vertical2/inventory_empty_title'];
    const desc = empty.regions['itemlist_vertical2/inventory_empty_description'];
    const shop = empty.regions.open_catalog_btn;
</script>

{#if loading}
    <div
        style={regionStyle(layout.top, layout.loading)}
        class="grid place-content-center"
        role="status"
    >
        {#if onretry}
            <Button variant={3} onclick={onretry}
                ><FlashLabel
                    text={i18n.t('generic.retry', 'Retry')}
                    textStyle="button_shiny_regular"
                    onloadfont={loadFlashFont}
                /></Button
            >
        {:else}
            <img
                src="/assets/images/layouts/inventory_download_icon.png"
                alt={i18n.t('generic.loading', 'Loading…')}
                class="pixel-art"
            />
        {/if}
    </div>
{:else}
    <div style={regionStyle(layout.top, empty)}>
        <div
            class="grid place-content-center"
            style={regionStyle(empty, empty.regions.image)}
        >
            <img
                src="/assets/images/layouts/inventory_inventory_empty.png"
                alt=""
                class="pixel-art max-w-none"
            />
        </div>
        <div
            class="flex flex-col"
            style={regionStyle(empty, list)}
            style:gap={list.variables.spacing + 'px'}
        >
            <FlashLabel
                text={i18n.t(title.caption)}
                {...layoutLabelProps(title)}
                topAligned
                onloadfont={loadFlashFont}
            />
            <FlashLabel
                text={i18n.t(desc.caption)}
                {...layoutLabelProps(desc)}
                topAligned
                onloadfont={loadFlashFont}
            />
        </div>
        <div style={regionStyle(empty, shop)}>
            <Button
                variant={3}
                class="size-full"
                onclick={() => windows.show('catalog')}
            >
                <FlashLabel
                    text={i18n.t(shop.caption)}
                    {...layoutLabelProps(shop)}
                    center
                    onloadfont={loadFlashFont}
                />
            </Button>
        </div>
    </div>
{/if}
