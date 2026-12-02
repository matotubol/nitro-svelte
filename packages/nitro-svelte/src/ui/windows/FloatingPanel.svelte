<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import type { Snippet } from 'svelte';
    import { on } from 'svelte/events';
    import { innerWidth, innerHeight } from 'svelte/reactivity/window';
    import { startPanelDrag } from '#base/lib/panelDrag';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';

    import type { WindowName } from '#base/runtime/windows/windows.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { type SkinSelection, themeVariables } from '#base/theme/selection';
    import { FRAME_SKINS } from '#base/theme/skins/surface';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';

    /*
     * The one window chrome: a draggable header, a close button, the stack order from the
     * window manager. A window that sizes to its content leaves width and height alone; one
     * that fills a fixed frame (the wired editor) names them and may offer a resize grip.
     */
    type Props = {
        /** window name — wires z-index, focus and close to the window manager */
        id: WindowName;
        /** Skin defaults inherited by themed controls inside this panel. */
        skins?: SkinSelection;
        variant?: 3;
        frameTint?: string;
        contentClass?: string;
        /** Allow full-width artwork; the feature then owns its content insets. */
        edgeToEdge?: boolean;
        contentBottomInset?: number;
        contentTopInset?: number;
        contentHorizontalInset?: number;
        clipContent?: boolean;
        keepInViewport?: boolean;
        resizeDirection?: 'all' | 'y';
        /** a second panel of the same window open at once; stacking keys on it too */
        instance?: string;
        title: string;
        children: Snippet;
        initialX?: number;
        initialY?: number;
        width?: number;
        height?: number;
        /** a grip at the bottom-right corner; the new size is reported, never kept here */
        resizable?: boolean;
        minWidth?: number;
        minHeight?: number;
        onresize?: (width: number, height: number) => void;
        onmove?: (x: number, y: number) => void;
        ontitleaction?: () => void;
        /** what the close button does; hides the window when absent */
        onclose?: () => void;
        /** a colour band down the header's left edge */
        accent?: string;
        /** the header's own controls, between the title and the close button */
        controls?: Snippet;
        /** kept mounted but off screen, so position and drafts survive */
        hidden?: boolean;
        inert?: boolean;
        /** the panel was clicked into: it is the frontmost now, and its owner may act on that */
        onactivate?: () => void;
    };

    const {
        id,
        skins = {},
        variant,
        frameTint = '#418db0',
        contentClass = '',
        edgeToEdge = false,
        contentBottomInset = 9,
        contentTopInset = 33,
        contentHorizontalInset = 5,
        clipContent = true,
        keepInViewport = false,
        resizeDirection = 'all',
        instance,
        title,
        children,
        initialX = 100,
        initialY = 100,
        width,
        height,
        resizable = false,
        minWidth = 200,
        minHeight = 120,
        onresize,
        onmove,
        ontitleaction,
        onclose,
        accent,
        controls,
        hidden = false,
        inert = false,
        onactivate,
    }: Props = $props();

    const activate = () => {
        windows.bringToFront(id, instance);
        onactivate?.();
    };

    // initial-value capture is intentional: props seed the position, dragging owns it after
    // svelte-ignore state_referenced_locally
    let x = $state(initialX);
    // svelte-ignore state_referenced_locally
    let y = $state(initialY);

    // the size the grip is dragging, so the panel follows the pointer before the owner answers
    let dragWidth = $state<number>();
    let dragHeight = $state<number>();

    const shownWidth = $derived(dragWidth ?? width);
    const shownHeight = $derived(dragHeight ?? height);
    function bounded(
        position: number,
        size: number | undefined,
        available: number | undefined,
    ) {
        return size === undefined || available === undefined
            ? position
            : Math.max(0, Math.min(position, available - size));
    }
    const shownX = $derived(
        keepInViewport ? bounded(x, shownWidth, innerWidth.current) : x,
    );
    const shownY = $derived(
        keepInViewport ? bounded(y, shownHeight, innerHeight.current) : y,
    );

    const startDrag = (event: PointerEvent) => {
        const startX = shownX;
        const startY = shownY;
        startPanelDrag(event, (deltaX, deltaY) => {
            x = startX + deltaX;
            y = startY + deltaY;
            onmove?.(x, y);
        });
    };

    const startResize = (event: PointerEvent) => {
        if (event.button !== 0) return;

        const grip = event.currentTarget as HTMLElement;
        const pointerId = event.pointerId;
        const startX = event.clientX;
        const startY = event.clientY;
        const startWidth = shownWidth ?? grip.parentElement?.offsetWidth ?? minWidth;
        const startHeight =
            shownHeight ?? grip.parentElement?.offsetHeight ?? minHeight;

        grip.setPointerCapture(pointerId);

        const move = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            dragWidth =
                resizeDirection === 'y'
                    ? startWidth
                    : Math.max(minWidth, Math.round(startWidth + e.clientX - startX));
            dragHeight = Math.max(
                minHeight,
                Math.round(startHeight + e.clientY - startY),
            );
        };

        const stop = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            if (dragWidth !== undefined && dragHeight !== undefined)
                onresize?.(dragWidth, dragHeight);

            dragWidth = undefined;
            dragHeight = undefined;
            offMove();
            offUp();
            offCancel();
        };

        const offMove = on(grip, 'pointermove', move);
        const offUp = on(grip, 'pointerup', stop);
        const offCancel = on(grip, 'pointercancel', stop);
    };

    const close = () => (onclose ? onclose() : windows.hide(id));
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<section
    style={themeVariables(
        variant === 3 ? { tabButton: 3, button: 0, ...skins } : skins,
    )}
    class={[
        'pixel-art pointer-events-auto absolute isolate flex max-h-[calc(100vh-72px)] flex-col',
        variant === 3
            ? 'text-black drop-shadow-[3px_3px_2px_#0006]'
            : 'rounded-md border border-black/40 bg-neutral-800/95 text-white shadow-xl',
    ]}
    style:left="{shownX}px"
    style:top="{shownY}px"
    style:width={shownWidth === undefined ? undefined : `${shownWidth}px`}
    style:height={shownHeight === undefined ? undefined : `${shownHeight}px`}
    style:z-index={windows.zIndexOf(id, instance)}
    data-window={id}
    data-instance={instance}
    {hidden}
    {inert}
    onpointerdowncapture={activate}
>
    {#if variant === 3}
        <NineSlice {...FRAME_SKINS[3]} tint={frameTint} />
        <NineSlice
            image={FRAME_SKINS[3].overlay}
            slice={FRAME_SKINS[3].slice}
            width={FRAME_SKINS[3].width}
        />
    {/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <header
        class={[
            'relative flex flex-none cursor-move items-center gap-3 select-none',
            variant === 3 ? 'mx-[9px] h-[33px] text-white' : 'h-card-header-h px-2',
        ]}
        style:border-left={accent ? `4px solid ${accent}` : undefined}
        style:height={variant === 3 ? `${contentTopInset}px` : undefined}
        onpointerdown={startDrag}
        ondblclick={ontitleaction
            ? event => {
                  if (!(
                      event.target instanceof Element && event.target.closest('button')
                  ))
                      ontitleaction();
              }
            : undefined}
    >
        {#if variant === 3}
            <span class="min-w-0 flex-1 px-6 text-center text-xs font-bold">
                <FlashLabel
                    text={title}
                    textStyle="u_frame_title"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    center
                    truncate
                />
            </span>
        {:else}
            <span class="min-w-0 flex-1 truncate text-sm font-bold">{title}</span>
        {/if}
        {#if controls}
            {@render controls()}
        {/if}
        <button
            type="button"
            class={variant === 3
                ? 'nitro-close-button absolute right-0 focus-visible:outline-2 focus-visible:outline-white'
                : 'cursor-pointer px-1 text-white/70 hover:text-white'}
            aria-label={i18n.t('generic.close')}
            onclick={close}
        >
            {#if variant !== 3}✕{/if}
        </button>
    </header>
    <div
        class={[
            'relative flex min-h-0 flex-1 flex-col',
            variant === 3
                ? clipContent
                    ? 'overflow-hidden'
                    : 'overflow-visible'
                : 'overflow-auto p-2',
            contentClass,
        ]}
        style:margin-bottom={variant === 3 ? `${contentBottomInset}px` : undefined}
        style:margin-inline={variant === 3 && !edgeToEdge
            ? `${contentHorizontalInset}px`
            : undefined}
    >
        {@render children()}
    </div>
    {#if resizable}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div
            class={variant === 3 ? 'nitro-frame-resize' : 'grip'}
            style:cursor={resizeDirection === 'y' ? 'ns-resize' : 'nwse-resize'}
            onpointerdown={startResize}
        ></div>
    {/if}
</section>

<style>
    .grip {
        position: absolute;
        right: 0;
        bottom: 0;
        width: 14px;
        height: 14px;
        cursor: nwse-resize;
        touch-action: none;
        background: linear-gradient(
            135deg,
            transparent 50%,
            rgb(255 255 255 / 0.35) 50%,
            rgb(255 255 255 / 0.35) 60%,
            transparent 60%,
            transparent 75%,
            rgb(255 255 255 / 0.35) 75%,
            rgb(255 255 255 / 0.35) 85%,
            transparent 85%
        );
    }
</style>
