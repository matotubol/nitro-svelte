<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { groupRegion } from './groupGeometry';
    import { resizedLayoutPosition } from '#base/ui/layout/layout';
    import { groupLayouts } from './groupLayouts.generated';

    const regions = groupLayouts.group.regions;
    type Field = keyof typeof regions;
    const {
        hit,
        field,
        text,
        onclick,
        dy = 0,
    }: {
        hit: Field;
        field: Field;
        text: string;
        onclick: () => void;
        dy?: number;
    } = $props();
    const label = $derived(regions[field]);
    let measuredWidth = $state(0);
    let measuredHeight = $state(0);
    const position = $derived(
        resizedLayoutPosition(
            label,
            measuredWidth || label.width,
            measuredHeight || label.height,
        ),
    );
</script>

<RegionButton
    class="cursor-pointer text-left"
    style={groupRegion(regions[hit], 0, dy)}
    {onclick}
    aria-label={text}
>
    <span
        class="caption"
        bind:clientWidth={measuredWidth}
        bind:clientHeight={measuredHeight}
        style:left={position.x + 'px'}
        style:top={position.y + 'px'}
    >
        <FlashLabel
            inline
            autoSizeField
            {...layoutLabelProps(label)}
            {text}
            onloadfont={loadFlashFont}
        />
    </span>
</RegionButton>

<style>
    .caption {
        position: absolute;
        display: inline-flex;
        width: max-content;
        align-items: center;
        white-space: nowrap;
        pointer-events: none;
    }
</style>
