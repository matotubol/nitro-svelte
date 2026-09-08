<script lang="ts">
    import type { Snippet } from 'svelte';
    import { ITEM_POPUP } from '#base/theme/skins/itemPopup';
    import Border from '#base/ui/surfaces/Border.svelte';
    import Tooltip from './Tooltip.svelte';

    const {
        text,
        children,
        content: itemContent,
    }: { text: string; children: Snippet; content: Snippet } = $props();
</script>

<Tooltip
    {text}
    placement="right"
    hideDelay={ITEM_POPUP.hideDelay}
    offset={ITEM_POPUP.offset}
    keepInViewport={false}
    chrome={false}
>
    {#snippet content()}
        <Border variant={0} class="text-center text-black">
            <div
                style:width="{ITEM_POPUP.width}px"
                style:padding-top="{ITEM_POPUP.contentTop}px"
                style:padding-bottom="{ITEM_POPUP.bottomInset}px"
            >
                <strong
                    class="absolute text-[12px]"
                    style:top="{ITEM_POPUP.titleInset}px"
                    style:left="{ITEM_POPUP.titleInset}px"
                    style:width="{ITEM_POPUP.titleWidth}px"
                    style:line-height="{ITEM_POPUP.titleHeight}px">{text}</strong
                >
                {@render itemContent()}
                <img
                    src={ITEM_POPUP.arrow.image}
                    alt=""
                    width={ITEM_POPUP.arrow.width}
                    height={ITEM_POPUP.arrow.height}
                    class="absolute top-1/2 -translate-y-1/2"
                    style:left="{1 - ITEM_POPUP.arrow.width}px"
                />
            </div>
        </Border>
    {/snippet}
    {@render children()}
</Tooltip>
