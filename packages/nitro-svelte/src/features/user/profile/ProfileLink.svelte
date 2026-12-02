<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { resizedLayoutPosition } from '#base/ui/layout/layout';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import RegionButton from '#base/ui/controls/RegionButton.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import type { profileLayout } from './profileLayout.generated';

    type LinkKey = Extract<
        keyof typeof profileLayout.regions,
        `${string}/change_own_attributes/change_${string}`
    >;
    const {
        region,
        fallback,
        onclick,
    }: {
        region: (typeof profileLayout.regions)[LinkKey];
        fallback: string;
        onclick: () => void;
    } = $props();
    let width = $state(0);
    let height = $state(0);
    const position = $derived(
        resizedLayoutPosition(
            { ...region, x: region.absoluteX, y: region.absoluteY },
            width || region.width,
            height || region.height,
        ),
    );
</script>

<RegionButton
    class="flex items-start leading-none"
    style={'position:absolute;left:' + position.x + 'px;top:' + position.y + 'px'}
    {onclick}
>
    <span class="flex w-max" bind:clientWidth={width} bind:clientHeight={height}>
        <FlashLabel
            inline
            autoSizeField
            {...layoutLabelProps(region)}
            text={i18n.t(region.caption, fallback)}
            onloadfont={loadFlashFont}
        />
    </span>
</RegionButton>
