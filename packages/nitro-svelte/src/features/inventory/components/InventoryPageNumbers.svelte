<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import { inventoryPages } from '../layouts/inventoryPages.generated';
    const field = layoutLabelProps(inventoryPages.furniturePage);
    const {
        pages,
        current,
        onchange,
    }: { pages: number; current: number; onchange: (page: number) => void } = $props();
    let hovered = $state(-1);
</script>

<div class="flex items-start gap-[2px]">
    {#each Array.from({ length: pages }, (_, i) => i) as page (page)}
        <button
            type="button"
            aria-current={page === current ? 'page' : undefined}
            aria-label={'Page ' + (page + 1)}
            onpointerenter={() => (hovered = page)}
            onpointerleave={() => (hovered = -1)}
            class="cursor-pointer bg-transparent p-0"
            onclick={() => onchange(page)}
        >
            <FlashLabel
                text={String(page)}
                {...field}
                color={page === current || page === hovered ? 0xff0000 : 0}
                format={{ ...field.format, underline: page === current }}
                inline
                autoSizeField
                topAligned
                onloadfont={loadFlashFont}
            />
        </button>
    {/each}
</div>
