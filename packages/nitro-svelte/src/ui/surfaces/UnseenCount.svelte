<script lang="ts">
    import type { FlashTextRenderer } from '#base/lib/flashText/flashTextRenderer';
    import Border from './Border.svelte';
    import FlashLabel from './FlashLabel.svelte';
    const {
        count,
        onloadfont,
    }: {
        count: number;
        onloadfont: (face: string) => Promise<FlashTextRenderer | null>;
    } = $props();
</script>

<Border variant={7} tint="#ee2924" class="h-[18px] px-[4px] text-white">
    <FlashLabel
        text={String(count)}
        textStyle="il_regular_white"
        fontFace="ubuntu-bold"
        inline
        autoSizeField
        topAligned
        {onloadfont}
    />
</Border>
