<script lang="ts">
    import type { Snippet } from 'svelte';
    import { TimerBag } from '#base/lib/TimerBag';

    import { windows } from '#base/runtime/windows/windows.state.svelte';

    /*
     * The hover label the flash client draws over toolbar icons, catalog offers and
     * room objects. Shared chrome, so it lives in ui/ rather than a copy per feature.
     *
     * Mounted on the body: FloatingPanel's drop-shadow filter creates a containing
     * block even for fixed children, otherwise offsetting and clipping the tooltip.
     *
     * The anchor's rect is read once per show — a hover is not per-frame work (rule 6) —
     * and the bubble reports its own size back through clientWidth/clientHeight, so the
     * placement math never has to guess how wide the text wrapped.
     */
    type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right' | 'cursor';

    type Props = {
        /** empty text renders no bubble at all, so a caller may pass an optional label */
        text: string;
        children: Snippet;
        placement?: TooltipPlacement;
        content?: Snippet;
        hideDelay?: number;
        showDelay?: number;
        offset?: number;
        keepInViewport?: boolean;
        chrome?: boolean;
    };

    const {
        text,
        children,
        placement = 'top',
        content,
        hideDelay = 0,
        showDelay = 0,
        offset = 6,
        keepInViewport = true,
        chrome = true,
    }: Props = $props();
    const timers = new TimerBag();
    $effect(() => () => timers.disposeAll());
    const portal = (element: HTMLElement) => {
        document.body.appendChild(element);
        return { destroy: () => element.remove() };
    };

    /** the gap the flash tooltip keeps between the pointer target and the bubble */
    /** the bubble never touches the window edge, whichever side it had to flip to */
    const VIEWPORT_MARGIN = 4;

    type Rect = { x: number; y: number; width: number; height: number };

    let anchor = $state<HTMLElement>();
    let anchorRect = $state<Rect | undefined>(undefined);
    let pointer: Rect | undefined;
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
        if (placement === 'cursor') {
            // The Flash tooltip window has bound_to_parent_rect set.
            const desktop = anchor?.closest('#ui-container')?.getBoundingClientRect();
            return {
                left: Math.max(
                    desktop?.left ?? 0,
                    Math.min(
                        rect.x + offset,
                        (desktop?.right ?? window.innerWidth) - width,
                    ),
                ),
                top: Math.max(
                    desktop?.top ?? 0,
                    Math.min(
                        rect.y + offset,
                        (desktop?.bottom ?? window.innerHeight) - height,
                    ),
                ),
            };
        }
        if (!keepInViewport)
            return {
                left:
                    placement === 'left'
                        ? rect.x - width - offset
                        : rect.x + rect.width + offset,
                top: rect.y + (rect.height - height) / 2,
            };

        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        if (placement === 'left' || placement === 'right') {
            const wantsRight =
                placement === 'right'
                    ? rect.x + rect.width + offset + width <= viewportWidth
                    : rect.x - offset - width < 0;

            return {
                left: wantsRight
                    ? rect.x + rect.width + offset
                    : rect.x - offset - width,
                top: clamp(
                    rect.y + rect.height / 2 - height / 2,
                    viewportHeight - height,
                ),
            };
        }

        const wantsBelow =
            placement === 'bottom'
                ? rect.y + rect.height + offset + height <= viewportHeight
                : rect.y - offset - height < 0;

        return {
            left: clamp(rect.x + rect.width / 2 - width / 2, viewportWidth - width),
            top: wantsBelow ? rect.y + rect.height + offset : rect.y - offset - height,
        };
    };

    const position = $derived(place(anchorRect, bubbleWidth, bubbleHeight));

    const show = () => {
        timers.disposeAll();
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
        timers.disposeAll();
        pointer = undefined;
        anchorRect = undefined;
    };
    function movePointer(event: PointerEvent) {
        if (placement !== 'cursor' || event.pointerType === 'touch' || !text) return;
        pointer = { x: event.clientX, y: event.clientY, width: 0, height: 0 };
        if (anchorRect) anchorRect = pointer;
    }
    function enter(event: PointerEvent) {
        if (placement !== 'cursor') return show();
        if (event.pointerType === 'touch' || !text) return;
        timers.disposeAll();
        movePointer(event);
        timers.timeout(() => {
            anchorRect = pointer;
        }, showDelay);
    }
    const hideLater = () => {
        timers.disposeAll();
        if (hideDelay > 0) timers.timeout(hide, hideDelay);
        else hide();
    };
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<span
    bind:this={anchor}
    class="tooltip-anchor"
    onpointerenter={enter}
    onpointermove={placement === 'cursor' ? movePointer : undefined}
    onpointerleave={hideLater}
    onpointercancel={hide}
    onpointerdown={placement === 'cursor' ? undefined : hide}
    onfocusin={placement === 'cursor' ? undefined : show}
    onfocusout={placement === 'cursor' ? undefined : hide}
>
    {@render children()}
</span>

{#if isOpen}
    <span
        use:portal
        class="tooltip-bubble"
        class:unstyled={!chrome}
        role="tooltip"
        bind:clientWidth={bubbleWidth}
        bind:clientHeight={bubbleHeight}
        style:left="{position.left}px"
        style:top="{position.top}px"
        style:z-index={windows.tooltipZIndex}
    >
        {#if content}{@render content()}{:else}{text}{/if}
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
    .tooltip-bubble.unstyled {
        max-width: none;
        padding: 0;
        border: 0;
        border-radius: 0;
        background: transparent;
        box-shadow: none;
        white-space: normal;
    }
</style>
