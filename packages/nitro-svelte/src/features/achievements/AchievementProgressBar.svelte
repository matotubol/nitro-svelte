<script lang="ts">
    import { prefersReducedMotion } from 'svelte/motion';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { achievementLayouts } from './achievementLayouts.generated';
    const {
        x,
        y,
        width,
        current,
        max,
        start = 0,
        levelKey,
        textKey,
    }: {
        x: number;
        y: number;
        width: number;
        current: number;
        max: number;
        start?: number;
        levelKey: string;
        textKey: string;
    } = $props();
    const layout = achievementLayouts.ProgressBar.regions;
    const target = $derived(
        max > 0 ? Math.max(0, Math.min(width, Math.round((width * current) / max))) : 0,
    );
    let fill: HTMLDivElement;
    let ink: HTMLSpanElement;
    let previous: { key: string; max: number; width: number } | undefined;
    $effect(() => {
        const last = previous;
        previous = { key: levelKey, max, width: target };
        if (
            !last ||
            last.key !== levelKey ||
            last.max !== max ||
            last.width === target ||
            prefersReducedMotion.current
        )
            return;

        // The quest bar covers at least one pixel per frame, and more for a large jump.
        // Let the browser play the width and blend tracks without a second frame loop.
        const widths = [last.width];
        let at = last.width;
        while (at !== target) {
            const step = Math.max(1, Math.round(Math.sqrt(Math.abs(target - at))) / 2);
            at =
                at < target ? Math.min(at + step, target) : Math.max(at - step, target);
            widths.push(at);
        }
        const duration = (widths.length - 1) * 16;
        const bar = fill.animate(
            widths.map(width => ({ width: width + 2 + 'px' })),
            duration,
        );
        const bitmap = ink.animate(
            widths.map(width => ({
                width: width + 'px',
                opacity: (width - last.width) / (target - last.width),
            })),
            duration,
        );
        return () => {
            bar.cancel();
            bitmap.cancel();
        };
    });
    const caption = $derived(
        i18n.t(textKey, '%progress%/%limit%', {
            progress: String(current + start),
            limit: String(max + start),
        }),
    );
</script>

<div
    class="track"
    style:left={x + 'px'}
    style:top={y + 'px'}
    style:width={width + 8 + 'px'}
    role="progressbar"
    aria-label={caption}
    aria-valuemin={0}
    aria-valuemax={Math.max(1, max)}
    aria-valuenow={Math.max(0, Math.min(max, current))}
>
    <div class="fill" bind:this={fill} style:width={target + 2 + 'px'}>
        <span bind:this={ink} style:width={target + 'px'}></span>
    </div>
    <div
        class="caption"
        style:left={layout.progress_txt.x + 1 + 'px'}
        style:width={width + 'px'}
    >
        <FlashLabel
            text={caption}
            textStyle="quest_bold"
            color={layout.progress_txt.font.color}
            size={layout.progress_txt.font.size}
            center
            onloadfont={loadFlashFont}
        />
    </div>
</div>

<style>
    .track {
        position: absolute;
        height: 23px;
        image-rendering: var(--ui-image-rendering);
        background:
            url('/assets/flash/achievements/progress-1.png') left top no-repeat,
            url('/assets/flash/achievements/progress-3.png') right top no-repeat;
    }
    .track::before {
        content: '';
        position: absolute;
        inset: 0 4px;
        background: url('/assets/flash/achievements/progress-2.png') repeat-x;
    }
    .fill {
        position: absolute;
        left: 4px;
        top: 3px;
        height: 17px;
        background: #ffff00 url('/assets/flash/achievements/progress-5.png') right
            center no-repeat;
    }
    .fill span {
        display: block;
        height: 17px;
        background: url('/assets/flash/achievements/progress-4.png') repeat-x;
    }
    .caption {
        position: absolute;
        top: 4px;
        height: 17px;
        display: grid;
        align-content: center;
        color: white;
        text-align: center;
    }
</style>
