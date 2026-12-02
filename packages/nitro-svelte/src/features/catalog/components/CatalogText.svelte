<script lang="ts">
    import { followLink } from '#base/features/navigation/api';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import type { FlashLabelFormat } from '#base/lib/flashText/flashTextRenderer';
    import {
        flashLabelStyles,
        type FlashLabelStyleName,
    } from '#base/theme/skins/flashLabelStyles';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { catalogTextRuns, type CatalogTextRun } from '../layouts/catalogTextRuns';
    const {
        text,
        textStyle = 'u_regular',
        color,
        wrap,
        rich = false,
        center = false,
        truncate = false,
        size,
        format,
    }: {
        text: string;
        textStyle?: FlashLabelStyleName;
        color?: string;
        wrap?: number | 'font';
        rich?: boolean;
        center?: boolean;
        truncate?: boolean;
        size?: number;
        format?: Partial<FlashLabelFormat>;
    } = $props();
    const style = $derived(flashLabelStyles[textStyle]);
    const ink = $derived(
        color
            ? Number.parseInt(color.slice(1), 16)
            : 'color' in style
              ? style.color
              : 0x333333,
    );
    const formatted = $derived(rich && /<\/?[\w]+\b[^>]*>|&(?:#\d+|\w+);/.test(text));
    const runs = $derived(formatted ? catalogTextRuns(text) : []);
</script>

<span
    class="catalog-text"
    style:color={color ?? '#' + ink.toString(16).padStart(6, '0')}
    style:font-size={(size ?? style.fontSize) + 'px'}
    class:font-normal={!style.face.includes('bold')}
    class:text-center={center}
    class:font-bold={style.face.includes('bold')}
    class:italic={style.face.includes('italic')}
>
    {#snippet runText(run: CatalogTextRun)}
        {@const bold = run.bold || style.face.includes('bold')}
        {@const italic = run.italic || style.face.includes('italic')}
        {@const face = bold
            ? italic
                ? 'u_bold_italic'
                : 'u_bold'
            : italic
              ? 'u_italic'
              : 'u_regular'}
        {#each run.text.split(/(\s+)/u) as word, index (index)}{#if word.trim()}<FlashLabel
                    inline
                    text={word}
                    {format}
                    textStyle={face}
                    size={run.size ?? size ?? style.fontSize}
                    color={parseInt((run.color ?? color ?? '#333333').slice(1), 16)}
                    onloadfont={loadFlashFont}
                />{:else}{word}{/if}{/each}
    {/snippet}
    {#if formatted}
        {#each runs as run, index (index)}<span
                class:font-bold={run.bold}
                class:italic={run.italic}
                class:underline={run.underline}
                style:color={run.color}
                style:font-size={run.size ? run.size + 'px' : undefined}
                >{#if run.link}{@const link = run.link}<button
                        type="button"
                        class="rich-link"
                        onclick={() => followLink(link)}>{@render runText(run)}</button
                    >{:else}{@render runText(run)}{/if}</span
            >{/each}
    {:else}
        <FlashLabel
            {text}
            {textStyle}
            {format}
            onloadfont={loadFlashFont}
            {wrap}
            {center}
            {truncate}
            {size}
            color={ink}
        />
    {/if}
</span>

<style>
    .rich-link {
        box-shadow: inset 0 -1px currentColor;
    }
    .catalog-text {
        display: block;
        min-width: 0;
        font-family: Ubuntu, sans-serif;
        white-space: pre-line;
        overflow-wrap: anywhere;
        line-height: 1.24;
    }
</style>
