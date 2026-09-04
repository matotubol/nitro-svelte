<script lang="ts">
    import type { Snippet } from 'svelte';
    import { on } from 'svelte/events';

    import type { WindowName } from '#base/core/windows.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';

    /*
     * The one window chrome: a draggable header, a close button, the stack order from the
     * window manager. A window that sizes to its content leaves width and height alone; one
     * that fills a fixed frame (the wired editor) names them and may offer a resize grip.
     */
    type Props = {
        /** window name — wires z-index, focus and close to the window manager */
        id: WindowName;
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
        /** what the close button does; hides the window when absent */
        onclose?: () => void;
        /** a colour band down the header's left edge */
        accent?: string;
        /** the header's own controls, between the title and the close button */
        controls?: Snippet;
        /** kept mounted but off screen, so position and drafts survive */
        hidden?: boolean;
        /** the panel was clicked into: it is the frontmost now, and its owner may act on that */
        onactivate?: () => void;
    };

    const {
        id,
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
        onclose,
        accent,
        controls,
        hidden = false,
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

    // Pointer-capture drag: move/up listeners live on the header element and
    // are removed on release; if the panel unmounts mid-drag they die with it.
    const startDrag = (event: PointerEvent) => {
        if (event.button !== 0) return;
        // pointer capture retargets the compatibility click to the header, so a drag
        // started from a header control would swallow that control's own click
        if ((event.target as HTMLElement | null)?.closest('button, input, label, select')) return;

        const header = event.currentTarget as HTMLElement;
        const pointerId = event.pointerId;
        const offsetX = event.clientX - x;
        const offsetY = event.clientY - y;

        header.setPointerCapture(pointerId);

        const move = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            x = e.clientX - offsetX;
            y = e.clientY - offsetY;
        };

        const stop = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            offMove();
            offUp();
            offCancel();
        };

        const offMove = on(header, 'pointermove', move);
        const offUp = on(header, 'pointerup', stop);
        const offCancel = on(header, 'pointercancel', stop);
    };

    const startResize = (event: PointerEvent) => {
        if (event.button !== 0) return;

        const grip = event.currentTarget as HTMLElement;
        const pointerId = event.pointerId;
        const startX = event.clientX;
        const startY = event.clientY;
        const startWidth = shownWidth ?? grip.parentElement?.offsetWidth ?? minWidth;
        const startHeight = shownHeight ?? grip.parentElement?.offsetHeight ?? minHeight;

        grip.setPointerCapture(pointerId);

        const move = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            dragWidth = Math.max(minWidth, Math.round(startWidth + e.clientX - startX));
            dragHeight = Math.max(minHeight, Math.round(startHeight + e.clientY - startY));
        };

        const stop = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            if (dragWidth !== undefined && dragHeight !== undefined) onresize?.(dragWidth, dragHeight);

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
    class="pointer-events-auto absolute flex max-h-[calc(100vh-72px)] flex-col rounded-md border border-black/40 bg-neutral-800/95 text-white shadow-xl"
    style:left="{x}px"
    style:top="{y}px"
    style:width={shownWidth === undefined ? undefined : `${shownWidth}px`}
    style:height={shownHeight === undefined ? undefined : `${shownHeight}px`}
    style:z-index={windows.zIndexOf(id, instance)}
    data-window={id}
    data-instance={instance}
    {hidden}
    onpointerdowncapture={activate}
>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <header
        class="h-card-header-h flex flex-none cursor-move items-center gap-3 px-2 select-none"
        style:border-left={accent ? `4px solid ${accent}` : undefined}
        onpointerdown={startDrag}
    >
        <span class="min-w-0 flex-1 truncate text-sm font-bold">{title}</span>
        {#if controls}
            {@render controls()}
        {/if}
        <button
            type="button"
            class="cursor-pointer px-1 text-white/70 hover:text-white"
            aria-label="Close"
            onclick={close}
        >
            ✕
        </button>
    </header>
    <div class="flex min-h-0 flex-1 flex-col overflow-auto p-2">
        {@render children()}
    </div>
    {#if resizable}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="grip" onpointerdown={startResize}></div>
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
        background: linear-gradient(135deg, transparent 50%, rgb(255 255 255 / 0.35) 50%, rgb(255 255 255 / 0.35) 60%, transparent 60%, transparent 75%, rgb(255 255 255 / 0.35) 75%, rgb(255 255 255 / 0.35) 85%, transparent 85%);
    }
</style>
