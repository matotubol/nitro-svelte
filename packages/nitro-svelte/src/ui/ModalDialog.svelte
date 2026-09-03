<script lang="ts">
    import type { Snippet } from 'svelte';

    import { windows } from '#base/core/windows.state.svelte';
    import { onDismiss } from '#base/lib/onDismiss.svelte';

    /*
     * A centred prompt over a dim layer: door prompts, purchase confirmations, the room
     * creator and room settings. Shared chrome, so it is ui/ rather than a copy in each
     * feature — the three behaviours a dialog owes the keyboard (Escape closes, the
     * backdrop closes, focus starts inside) are written once here.
     *
     * Not a FloatingPanel: a modal is not a window. It never enters windows.visible, is
     * not draggable, and always draws above the whole stack.
     */
    type Props = {
        title: string;
        onclose: () => void;
        children: Snippet;
        /** the button row; rendered flush at the bottom of the body */
        actions?: Snippet;
        width?: number;
        /** an in-flight request holds the dialog open until the server answers */
        busy?: boolean;
        /** a colour band down the header's left edge, for dialogs that belong to a family */
        accent?: string;
    };

    const {
        title,
        onclose,
        children,
        actions,
        width = 260,
        busy = false,
        accent,
    }: Props = $props();

    let dialog = $state<HTMLElement>();

    // a modal is always open while mounted; the owner unmounts it to close
    onDismiss(
        () => !busy,
        () => [dialog],
        () => onclose(),
    );
</script>

<div class="modal-layer" style:z-index={windows.modalZIndex}>
    <div
        bind:this={dialog}
        class="modal"
        style:width="{width}px"
        role="dialog"
        aria-modal="true"
        aria-label={title}
    >
        <header class="modal-header" style:border-left={accent ? `4px solid ${accent}` : undefined}>
            <span class="modal-title">{title}</span>
            <button
                type="button"
                class="modal-close"
                aria-label="Close"
                disabled={busy}
                onclick={onclose}
            >
                ✕
            </button>
        </header>
        <div class="modal-body">
            {@render children()}
        </div>
        {#if actions}
            <div class="modal-actions">
                {@render actions()}
            </div>
        {/if}
    </div>
</div>

<style>
    .modal-layer {
        position: absolute;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgb(0 0 0 / 0.45);
        pointer-events: auto;
    }

    .modal {
        display: flex;
        max-height: calc(100% - 32px);
        flex-direction: column;
        border: 1px solid rgb(0 0 0 / 0.4);
        border-radius: 6px;
        background: rgb(38 37 34 / 0.98);
        color: #ffffff;
        box-shadow: 0 8px 24px rgb(0 0 0 / 0.5);
    }

    .modal-header {
        display: flex;
        height: var(--spacing-card-header-h);
        flex: 0 0 auto;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 0 8px;
        user-select: none;
    }

    .modal-title {
        font-size: 13px;
        font-weight: 700;
    }

    .modal-close {
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.7);
        cursor: pointer;
    }

    .modal-close:hover:not(:disabled) {
        color: #ffffff;
    }

    .modal-close:disabled {
        cursor: default;
        opacity: 0.35;
    }

    .modal-body {
        min-height: 0;
        flex: 1 1 auto;
        overflow: auto;
        padding: 8px;
        font-size: 12px;
        line-height: 1.45;
    }

    .modal-actions {
        display: flex;
        flex: 0 0 auto;
        justify-content: flex-end;
        gap: 6px;
        padding: 0 8px 8px;
    }
</style>
