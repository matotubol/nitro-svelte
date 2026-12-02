<script lang="ts">
    import type { Snippet } from 'svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import Tooltip from './Tooltip.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';

    const {
        text,
        delay = 500,
        children,
    }: { text: string; delay?: number; children: Snippet } = $props();
</script>

<Tooltip {text} placement="cursor" showDelay={delay} offset={20} chrome={false}>
    {#snippet content()}
        <span class="flash-tip">
            <FlashLabel
                {text}
                textStyle="u_tool_tip"
                inline
                autoSizeField
                topAligned
                onloadfont={loadFlashFont}
            />
        </span>
    {/snippet}
    {@render children()}
</Tooltip>

<style>
    /* habbo_window_layout_tooltip and the six-pixel corners of tooltip_skin. */
    .flash-tip {
        display: flex;
        align-items: flex-start;
        height: 22px;
        width: max-content;
        padding: 6px 6px 0;
        border-image: var(--tooltip-0-default-src) 6 fill / 6px;
        image-rendering: var(--ui-image-rendering);
        color: white;
        font:
            11px/22px Ubuntu,
            sans-serif;
        text-align: center;
    }
</style>
