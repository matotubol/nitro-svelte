<script lang="ts">
    import type { Snippet } from 'svelte';
    import { on } from 'svelte/events';

    import type { WindowName } from '#base/core/windows.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';

    type Props = {
        /** window name — wires z-index, focus and close to the window manager */
        id: WindowName;
        title: string;
        children: Snippet;
        initialX?: number;
        initialY?: number;
    };

    const { id, title, children, initialX = 100, initialY = 100 }: Props = $props();

    // initial-value capture is intentional: props seed the position, dragging owns it after
    // svelte-ignore state_referenced_locally
    let x = $state(initialX);
    // svelte-ignore state_referenced_locally
    let y = $state(initialY);

    // Pointer-capture drag: move/up listeners live on the header element and
    // are removed on release; if the panel unmounts mid-drag they die with it.
    const startDrag = (event: PointerEvent) => {
        if (event.button !== 0) return;
        // pointer capture retargets the compatibility click to the header, so a drag
        // started from a header control would swallow that control's own click
        if ((event.target as HTMLElement | null)?.closest('button')) return;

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
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<section
    class="pointer-events-auto absolute flex flex-col rounded-md border border-black/40 bg-neutral-800/95 text-white shadow-xl"
    style:left="{x}px"
    style:top="{y}px"
    style:z-index={windows.zIndexOf(id)}
    onpointerdowncapture={() => windows.bringToFront(id)}
>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <header
        class="h-card-header-h flex cursor-move items-center justify-between gap-4 px-2 select-none"
        onpointerdown={startDrag}
    >
        <span class="text-sm font-bold">{title}</span>
        <button
            type="button"
            class="cursor-pointer px-1 text-white/70 hover:text-white"
            aria-label="Close"
            onclick={() => windows.hide(id)}
        >
            ✕
        </button>
    </header>
    <div class="min-h-0 flex-1 overflow-auto p-2">
        {@render children()}
    </div>
</section>
