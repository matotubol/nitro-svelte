<script lang="ts">
    import type { Snippet } from 'svelte';

    import { windows } from '#base/core/windows.state.svelte';

    /*
     * The hover label the flash client draws over toolbar icons, catalog offers and
     * room objects. Shared chrome, so it lives in ui/ rather than a copy per feature.
     *
     * Fixed-positioned and portalled to the viewport by that alone: a tooltip inside a
     * FloatingPanel's scroll box would be clipped by it, and every panel has one.
     *
     * The anchor's rect is read once per show — a hover is not per-frame work (rule 6) —
     * and the bubble reports its own size back through clientWidth/clientHeight, so the
     * placement math never has to guess how wide the text wrapped.
     */
    type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right';

    type Props = {
        /** empty text renders no bubble at all, so a caller may pass an optional label */
        text: string;
        children: Snippet;
        placement?: TooltipPlacement;
    };

    const { text, children, placement = 'top' }: Props = $props();

    /** the gap the flash tooltip keeps between the pointer target and the bubble */
    const OFFSET = 6;
    /** the bubble never touches the window edge, whichever side it had to flip to */
    const VIEWPORT_MARGIN = 4;

    type Rect = { x: number; y: number; width: number; height: number };

    let anchor = $state<HTMLElement>();
    let anchorRect = $state<Rect | undefined>(undefined);
    let bubbleWidth = $state(0);
    let bubbleHeight = $state(0);

    const isOpen = $derived(text.length > 0 && !!anchorRect);

    const clamp = (value: number, max: number): number =>
        Math.max(VIEWPORT_MARGIN, Math.min(value, max - VIEWPORT_MARGIN));

    /*
     * Placement is a preference, not a promise: a bubble that would leave the viewport
     * flips to the opposite side, then the cross axis is clamped into it. Returns
     * viewport coordinates, which is what `position: fixed` wants.
     */
    const place = (rect: Rect | undefined, width: number, height: number) => {
        if (!rect) return { left: 0, top: 0 };

        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        if (placement === 'left' || placement === 'right') {
            const wantsRight =
                placement === 'right'
                    ? rect.x + rect.width + OFFSET + width <= viewportWidth
                    : rect.x - OFFSET - width < 0;

            return {
                left: wantsRight
                    ? rect.x + rect.width + OFFSET
                    : rect.x - OFFSET - width,
                top: clamp(
                    rect.y + rect.height / 2 - height / 2,
                    viewportHeight - height,
                ),
            };
        }

        const wantsBelow =
            placement === 'bottom'
                ? rect.y + rect.height + OFFSET + height <= viewportHeight
                : rect.y - OFFSET - height < 0;

        return {
            left: clamp(rect.x + rect.width / 2 - width / 2, viewportWidth - width),
            top: wantsBelow ? rect.y + rect.height + OFFSET : rect.y - OFFSET - height,
        };
    };

    const position = $derived(place(anchorRect, bubbleWidth, bubbleHeight));

    const show = () => {
        const element = anchor;

        if (!element || !text.length) return;

        const rect = element.getBoundingClientRect();

        anchorRect = {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
        };
    };

    const hide = () => {
        anchorRect = undefined;
    };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
    bind:this={anchor}
    class="tooltip-anchor"
    onpointerenter={show}
    onpointerleave={hide}
    onpointerdown={hide}
    onfocusin={show}
    onfocusout={hide}
>
    {@render children()}
</span>

{#if isOpen}
    <span
        class="tooltip-bubble"
        role="tooltip"
        bind:clientWidth={bubbleWidth}
        bind:clientHeight={bubbleHeight}
        style:left="{position.left}px"
        style:top="{position.top}px"
        style:z-index={windows.tooltipZIndex}
    >
        {text}
    </span>
{/if}

<style>
    /*
     * Layout-neutral: the wrapper hugs its trigger and refuses to shrink, because it
     * has taken the trigger's place as the flex child. A toolbar group that clips its
     * icons on collapse must go on clipping them, not squashing them.
     */
    .tooltip-anchor {
        display: inline-flex;
        flex-shrink: 0;
    }

    .tooltip-bubble {
        position: fixed;
        max-width: 220px;
        padding: 2px 6px;
        border: 1px solid rgb(0 0 0 / 0.5);
        border-radius: 4px;
        background: rgb(255 255 255 / 0.95);
        color: #000000;
        font-size: 11px;
        line-height: 15px;
        white-space: pre-line;
        box-shadow: 0 2px 6px rgb(0 0 0 / 0.4);
        pointer-events: none;
    }
</style>
