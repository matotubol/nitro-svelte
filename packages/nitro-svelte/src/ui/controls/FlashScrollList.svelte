<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { HTMLAttributes } from 'svelte/elements';
    import { scrollbarBindings, scrollbarVariables } from '#base/theme/skins/scrollbar';

    type Props = {
        children: Snippet;
        variant?: 0 | 3 | 100;
        class?: HTMLAttributes<HTMLDivElement>['class'];
        style?: string;
        'aria-label'?: string;
        ref?: HTMLDivElement;
    };
    let {
        children,
        variant = 3,
        class: className,
        style = '',
        'aria-label': label,
        ref = $bindable(),
    }: Props = $props();
    const viewportId = $props.id();
    let pageHeight = $state(0);
    let contentHeight = $state(0);
    let railHeight = $state(0);
    let top = $state(0);
    const range = $derived(Math.max(0, contentHeight - pageHeight));
    // The classic slider_bar has a 12px minimum, Illumina uses a 9px bar with no arrow buttons.
    const thumbSize = $derived(
        Math.min(
            railHeight,
            Math.max(
                variant === 100 ? 9 : 12,
                Math.round((railHeight * pageHeight) / Math.max(1, contentHeight)),
            ),
        ),
    );
    const travel = $derived(railHeight - thumbSize);
    const thumbY = $derived(range ? Math.round((top / range) * travel) : 0);
    let drag: { id: number; y: number; top: number } | undefined;
    function moveTo(value: number) {
        if (ref) ref.scrollTop = Math.max(0, Math.min(range, value));
    }
    function dragStart(event: PointerEvent) {
        if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag = { id: event.pointerId, y: event.clientY, top };
    }
    function dragMove(event: PointerEvent) {
        if (drag?.id === event.pointerId && travel > 0)
            moveTo(drag.top + ((event.clientY - drag.y) * range) / travel);
    }
    function key(event: KeyboardEvent) {
        switch (event.key) {
            case 'ArrowUp':
                moveTo(top - 16);
                break;
            case 'ArrowDown':
                moveTo(top + 16);
                break;
            case 'PageUp':
                moveTo(top - pageHeight);
                break;
            case 'PageDown':
                moveTo(top + pageHeight);
                break;
            case 'Home':
                moveTo(0);
                break;
            case 'End':
                moveTo(range);
                break;
            default:
                return;
        }
        event.preventDefault();
    }
</script>

<div
    class={['flash-scroll-list', className]}
    style="{scrollbarVariables(variant)};{scrollbarBindings()};{style}"
>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
        id={viewportId}
        class="viewport"
        bind:this={ref}
        bind:clientHeight={pageHeight}
        tabindex="0"
        aria-label={label}
        onscroll={e => (top = e.currentTarget.scrollTop)}
    >
        <div class="items" bind:offsetHeight={contentHeight}>{@render children()}</div>
    </div>
    {#if range > 0}
        <div class="scroll-control">
            {#if variant !== 100}<button
                    type="button"
                    class="arrow up"
                    aria-label="Scroll up"
                    disabled={top <= 0}
                    onclick={() => moveTo(top - 16)}
                ></button>{/if}
            <div class="rail" bind:clientHeight={railHeight}>
                <button
                    class="track"
                    type="button"
                    aria-label="Scroll one page"
                    tabindex="-1"
                    onclick={e =>
                        moveTo(
                            top +
                                (e.clientY -
                                    e.currentTarget.getBoundingClientRect().top <
                                thumbY
                                    ? -pageHeight
                                    : pageHeight),
                        )}
                ></button>
                <div
                    class="thumb"
                    role="scrollbar"
                    aria-label={label ?? 'Scroll list'}
                    aria-controls={viewportId}
                    aria-valuenow={Math.round(top)}
                    aria-valuemin={0}
                    aria-valuemax={range}
                    aria-orientation="vertical"
                    tabindex="0"
                    style:height={thumbSize + 'px'}
                    style:top={thumbY + 'px'}
                    onpointerdown={dragStart}
                    onpointermove={dragMove}
                    onlostpointercapture={() => (drag = undefined)}
                    onkeydown={key}
                ></div>
            </div>
            {#if variant !== 100}<button
                    type="button"
                    class="arrow down"
                    aria-label="Scroll down"
                    disabled={top >= range}
                    onclick={() => moveTo(top + 16)}
                ></button>{/if}
        </div>
    {/if}
</div>

<style>
    .flash-scroll-list {
        display: flex;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
    }
    .viewport {
        flex: 1;
        min-width: 0;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        scrollbar-width: none;
        overscroll-behavior: contain;
    }
    .viewport::-webkit-scrollbar {
        display: none;
    }
    .items {
        display: flow-root;
    }
    .scroll-control {
        display: flex;
        flex-direction: column;
        flex: 0 0 var(--scroll-size);
        min-height: 0;
        image-rendering: var(--ui-image-rendering);
    }
    .rail {
        position: relative;
        flex: 1;
        min-height: 0;
    }
    .track,
    .thumb {
        position: absolute;
        left: 0;
        width: 100%;
        border: 0;
        padding: 0;
    }
    .track {
        inset: 0;
        height: 100%;
        background: var(--scroll-vertical-track-background);
        border-image: var(--scroll-vertical-track-border);
    }
    .thumb {
        touch-action: none;
        background: var(--scroll-vertical-background);
        background-clip: var(--scroll-vertical-background-clip);
        border-style: solid;
        border-width: calc(var(--scroll-cap) * 1px) 0;
        border-image: var(--scroll-vertical-default) var(--scroll-vertical-slice) /
            calc(var(--scroll-cap) * 1px) 0 var(--scroll-vertical-repeat);
    }
    .thumb:hover {
        border-image-source: var(--scroll-vertical-hovering);
        background-image: var(--scroll-vertical-hover-background);
    }
    .thumb:active {
        border-image-source: var(--scroll-vertical-pressed);
        background-image: var(--scroll-vertical-pressed-background);
    }
    .arrow {
        flex: 0 0 16px;
        width: 100%;
        padding: 0;
        border: 0;
        background-color: transparent;
        background-repeat: no-repeat;
        background-position: var(--scroll-arrow-default) 0;
    }
    .up {
        background-image: var(--scrollbarsliderbuttonup-src);
    }
    .down {
        background-image: var(--scrollbarsliderbuttondown-src);
    }
    .arrow:hover {
        background-position: var(--scroll-arrow-hover) 0;
    }
    .arrow:active {
        background-position: var(--scroll-arrow-active) 0;
    }
    .arrow:disabled {
        background-position: var(--scroll-arrow-disabled) 0;
    }
</style>
