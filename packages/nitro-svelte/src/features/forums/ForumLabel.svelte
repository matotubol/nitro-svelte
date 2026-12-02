<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';

    const {
        region,
        text,
        bold,
        italic,
        inline = false,
        center,
        truncate = false,
        maxLines,
        wrap,
    }: {
        region: Parameters<typeof layoutLabelProps>[0];
        text: string;
        bold?: boolean;
        italic?: boolean;
        inline?: boolean;
        center?: boolean;
        truncate?: boolean;
        maxLines?: number;
        wrap?: number;
    } = $props();
    const paint = $derived(layoutLabelProps(region, 'u_regular'));
    // The list controllers override the weight on an unread row. Message formatting
    // can independently add bold and italic within a paragraph.
    const fontFace = $derived(
        bold === undefined && italic === undefined
            ? paint.fontFace
            : bold
              ? italic
                  ? 'ubuntu-bold-italic'
                  : 'ubuntu-bold'
              : italic
                ? 'ubuntu-italic'
                : 'ubuntu-regular',
    );
</script>

<FlashLabel
    {...paint}
    {fontFace}
    {text}
    {inline}
    center={center ?? paint.center}
    {truncate}
    {maxLines}
    wrap={wrap ?? paint.wrap}
    onloadfont={loadFlashFont}
/>
