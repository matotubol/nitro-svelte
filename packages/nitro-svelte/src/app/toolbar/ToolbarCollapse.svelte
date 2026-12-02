<script lang="ts">
    import Border from '#base/ui/surfaces/Border.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { barLayout } from './toolbarLayout.generated';

    const {
        side,
        collapsed,
        label,
        onclick,
    }: {
        side: 'left' | 'right';
        collapsed: boolean;
        label: string;
        onclick: () => void;
    } = $props();
    const left = $derived(side === 'left');
    const box = $derived(
        left
            ? collapsed
                ? barLayout.leftExpand
                : barLayout.leftArrow
            : collapsed
              ? barLayout.friendExpand
              : barLayout.friendCollapse,
    );
</script>

<button
    type="button"
    aria-label={label}
    aria-expanded={!collapsed}
    {onclick}
    class="collapse-arrow"
    style:width={box.width + 'px'}
    style:height={box.height + 'px'}
>
    {#if !left}
        <span style={regionStyle(box, barLayout.friendArrowFrame)}>
            <Border variant={2} tint="#3b3933" class="size-full" />
        </span>
    {/if}
    <span style={regionStyle(box, barLayout.leftArrowBitmap)}>
        <img
            class="glyph"
            class:flip={left === collapsed}
            src="/assets/images/room-tools/roomtools_minimizebutton.png"
            alt=""
        />
    </span>
</button>

<style>
    .collapse-arrow {
        position: relative;
        display: block;
        background: transparent;
        padding: 0;
        border: 0;
        cursor: pointer;
    }
    .collapse-arrow:focus-visible {
        outline: 2px solid #21c1e2;
        outline-offset: -2px;
    }
    /* Flash truncates (13 - 6) / 2 and (45 - 8) / 2 before mirroring the bitmap. */
    .glyph {
        position: absolute;
        left: 3px;
        top: 18px;
        image-rendering: var(--ui-image-rendering);
    }
    .flip {
        transform: scaleX(-1);
    }
</style>
