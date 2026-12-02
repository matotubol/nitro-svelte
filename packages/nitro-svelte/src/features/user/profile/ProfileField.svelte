<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { layoutLabelProps } from '#base/ui/layout/xmlText';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import type { profileLayout } from './profileLayout.generated';
    import { profileTextRuns } from './profileText';

    type Region = (typeof profileLayout.regions)[keyof typeof profileLayout.regions];
    const {
        region,
        text,
        fallback = '',
        values = {},
        truncate = false,
        positioned = false,
    }: {
        region: Region;
        text?: string;
        fallback?: string;
        values?: Record<string, string>;
        truncate?: boolean;
        positioned?: boolean;
    } = $props();
    const base = $derived(layoutLabelProps(region));
    const runs = $derived(
        text === undefined
            ? profileTextRuns(
                  'caption' in region ? i18n.t(region.caption, fallback) : fallback,
                  values,
              )
            : [{ text, bold: false }],
    );
</script>

{#each runs as run, index (index)}
    <FlashLabel
        {...base}
        topAligned={positioned}
        class={positioned ? (base.wrap ? 'w-full' : 'shrink-0') : undefined}
        text={run.text}
        inline={runs.length > 1 || (!truncate && base.wrap === undefined)}
        {truncate}
        maxLines={base.wrap ? 2 : undefined}
        fontFace={run.bold ? 'ubuntu-bold' : base.fontFace}
        onloadfont={loadFlashFont}
    />
{/each}
