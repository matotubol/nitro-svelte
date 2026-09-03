<script lang="ts">
    import type { Snippet } from 'svelte';
    import { on } from 'svelte/events';

    import type { DockWindowName } from '#base/core/windows.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import { readTabValue, writeTabValue } from '#base/lib/tabStorage';

    type Props = {
        /** window name — the shell opens and closes the rail through it */
        id: DockWindowName;
        title: string;
        children: Snippet;
    };

    const { id, title, children }: Props = $props();

    const MIN_WIDTH = 260;
    const MAX_WIDTH = 720;
    const DEFAULT_WIDTH = 340;

    const clamp = (value: number): number =>
        Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(value)));

    const stored = (): number => {
        const saved = Number(readTabValue('dockRailWidth'));

        return Number.isFinite(saved) && saved > 0 ? clamp(saved) : DEFAULT_WIDTH;
    };

    /*
     * The rail takes its width out of the flex row, so the stage host shrinks with it and
     * the engine's own ResizeObserver moves the camera — nothing here measures the canvas.
     * The width is read once and owned by the drag afterwards.
     */
    let width = $state(stored());

    // Pointer-capture drag: move/up live on the handle and come off on release, so a rail
    // that closes mid-drag takes its listeners with it.
    const startResize = (event: PointerEvent) => {
        if (event.button !== 0) return;

        const handle = event.currentTarget as HTMLElement;
        const pointerId = event.pointerId;
        const startX = event.clientX;
        const startWidth = width;

        handle.setPointerCapture(pointerId);

        const move = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            // the rail is on the right, so dragging left widens it
            width = clamp(startWidth + (startX - e.clientX));
        };

        const stop = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            writeTabValue('dockRailWidth', String(width));

            offMove();
            offUp();
            offCancel();
        };

        const offMove = on(handle, 'pointermove', move);
        const offUp = on(handle, 'pointerup', stop);
        const offCancel = on(handle, 'pointercancel', stop);
    };
</script>

<aside class="dock-rail" style="width: {width}px">
    <div
        class="dock-resize"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize panel"
        onpointerdown={startResize}
    ></div>
    <header class="dock-header">
        <span class="truncate">{title}</span>
        <button
            type="button"
            class="dock-close"
            aria-label="Close"
            onclick={() => windows.hide(id)}
        >
            &times;
        </button>
    </header>
    <div class="dock-body">
        {@render children()}
    </div>
</aside>

<style>
    .dock-rail {
        position: relative;
        display: flex;
        flex: none;
        flex-direction: column;
        /* the toolbar keeps the full width of the screen underneath the rail */
        height: calc(100% - var(--spacing-toolbar-h));
        border-left: 1px solid var(--color-neutral-600);
        background: var(--color-neutral-800);
        color: white;
        pointer-events: auto;
    }

    .dock-resize {
        position: absolute;
        top: 0;
        left: -3px;
        z-index: 1;
        width: 6px;
        height: 100%;
        cursor: col-resize;
        touch-action: none;
    }

    .dock-header {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 8px;
        border-bottom: 1px solid var(--color-neutral-600);
        font-size: 12px;
        font-weight: 700;
    }

    .dock-close {
        flex: none;
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: inherit;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
    }

    .dock-body {
        display: flex;
        flex: 1 1 auto;
        min-height: 0;
        flex-direction: column;
        overflow: hidden;
    }
</style>
