<script lang="ts">
    import type { GuildEditorDataMessageType } from '@nitrodevco/nitro-packets';
    import { groupLayouts } from './groupLayouts.generated';
    const {
        label,
        colors,
        value,
        onchange,
    }: {
        label: string;
        colors: GuildEditorDataMessageType['badgeColors'];
        value: number;
        onchange: (id: number) => void;
    } = $props();
    const cell = groupLayouts.badge_color_item;
</script>

<div
    class="swatches"
    role="group"
    aria-label={label}
    style:--cell-width={cell.width + 'px'}
    style:--cell-height={cell.height + 'px'}
>
    {#each colors as { colorId, color } (colorId)}
        <button
            type="button"
            title={'#' + color}
            aria-label={label + ' #' + color}
            aria-pressed={colorId === value}
            onclick={() => onchange(colorId)}
            style:--swatch={'#' + color}
        ></button>
    {/each}
</div>

<style>
    .swatches {
        display: grid;
        grid-template-columns: repeat(auto-fill, var(--cell-width));
        grid-auto-rows: var(--cell-height);
        align-content: start;
        overflow: clip;
        max-height: 100%;
    }
    button {
        width: var(--cell-width);
        height: var(--cell-height);
        position: relative;
        border: 0;
        padding: 0;
        cursor: pointer;
        background: url('/assets/flash/groups/color_chooser_bg.png') no-repeat;
        image-rendering: var(--ui-image-rendering);
    }
    button::before,
    button[aria-pressed='true']::after {
        content: '';
        position: absolute;
        inset: 0;
    }
    button::before {
        background: var(--swatch);
        mask: url('/assets/flash/groups/color_chooser_fg.png') no-repeat;
    }
    button[aria-pressed='true']::after {
        background: url('/assets/flash/groups/color_chooser_selected.png') no-repeat;
    }
    button:focus-visible {
        outline: 1px dashed black;
        outline-offset: -2px;
    }
</style>
