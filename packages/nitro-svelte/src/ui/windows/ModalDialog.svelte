<script lang="ts">
    import type { Snippet } from 'svelte';

    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import { startPanelDrag } from '#base/lib/panelDrag';
    import { onDismiss } from '#base/lib/onDismiss.svelte';
    import NineSlice from '#base/ui/surfaces/NineSlice.svelte';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { FRAME_SKINS } from '#base/theme/skins/surface';
    import { type SkinSelection, themeVariables } from '#base/theme/selection';

    /** Shared dialog chrome. The backdrop and outside dismissal apply to modal prompts. */
    type Props = {
        title: string;
        onclose: () => void;
        children: Snippet;
        /** the button row; rendered flush at the bottom of the body */
        actions?: Snippet;
        width?: number;
        height?: number;
        variant?: 3;
        frameTint?: string;
        contentInsets?: { top: number; horizontal: number; bottom: number };
        hideClose?: boolean;
        dismissOnOutside?: boolean;
        /** Floating prompts let players keep interacting with the room. */
        modal?: boolean;
        /** Design position in the UI container. Omit to center the dialog. */
        position?: { x: number; y: number };
        skins?: SkinSelection;
        draggable?: boolean;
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
        height,
        variant,
        frameTint = '#418db0',
        contentInsets = { top: 25, horizontal: 6, bottom: 7 },
        hideClose = false,
        dismissOnOutside = true,
        modal = true,
        position,
        skins = {},
        draggable = false,
        busy = false,
        accent,
    }: Props = $props();

    let dialog = $state<HTMLElement>();
    let offsetX = $state(0);
    let offsetY = $state(0);
    const startDrag = (event: PointerEvent) => {
        if (!draggable) return;
        const startX = offsetX;
        const startY = offsetY;
        startPanelDrag(event, (deltaX, deltaY) => {
            offsetX = startX + deltaX;
            offsetY = startY + deltaY;
        });
    };

    onDismiss(
        () => modal && !busy,
        () => [dialog],
        reason => {
            if (dismissOnOutside || reason === 'escape') onclose();
        },
    );
</script>

<div
    class="modal-layer"
    class:modal-backdrop={modal}
    style:z-index={windows.modalZIndex}
>
    <div
        bind:this={dialog}
        style={themeVariables(skins)}
        class={[
            'pointer-events-auto',
            position ? 'absolute' : 'relative',
            variant === 3 ? 'isolate text-black' : 'modal',
            variant === 3 &&
                (modal ? 'drop-shadow-lg' : 'drop-shadow-[3px_3px_2px_#0006]'),
        ]}
        style:width="{width}px"
        style:left={position
            ? `min(${position.x}px, max(0px, calc(100% - ${width}px)))`
            : undefined}
        style:top={position
            ? height === undefined
                ? `${position.y}px`
                : `min(${position.y}px, max(0px, calc(100% - ${height}px)))`
            : undefined}
        style:height={height === undefined ? undefined : `${height}px`}
        style:translate="{offsetX}px {offsetY}px"
        role="dialog"
        tabindex="-1"
        aria-modal={modal || undefined}
        aria-label={title}
        onkeydown={event => {
            if (!modal && !busy && event.key === 'Escape') onclose();
        }}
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
            onpointerdown={startDrag}
            style:cursor={draggable ? 'move' : undefined}
            class={variant === 3
                ? 'relative flex h-[25px] items-center justify-center px-8 text-xs font-bold text-white'
                : 'modal-header'}
            style:border-left={accent ? `4px solid ${accent}` : undefined}
        >
            {#if variant === 3}
                <FlashLabel
                    text={title}
                    textStyle="u_frame_title"
                    onloadfont={loadFlashFont}
                    color={0xffffff}
                    class="w-full text-center"
                    center
                    truncate
                />
            {:else}
                <span class="modal-title">{title}</span>
            {/if}
            {#if !hideClose}
                <button
                    type="button"
                    class={variant === 3
                        ? 'nitro-close-button absolute top-[6px] right-[9px] disabled:cursor-default disabled:opacity-35'
                        : 'modal-close'}
                    aria-label="Close"
                    disabled={busy}
                    onclick={onclose}
                >
                    {#if variant !== 3}✕{/if}
                </button>
            {/if}
        </header>
        <div
            class={variant === 3 ? 'themed-body' : 'modal-body'}
            class:themed-body-flow={variant === 3 && height === undefined}
            style:--body-top="{contentInsets.top}px"
            style:--body-inline="{contentInsets.horizontal}px"
            style:--body-bottom="{contentInsets.bottom}px"
        >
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
        pointer-events: none;
    }

    .modal-backdrop {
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

    .themed-body {
        position: absolute;
        inset: var(--body-top) var(--body-inline) var(--body-bottom);
    }

    .themed-body-flow {
        position: relative;
        inset: auto;
        margin: calc(var(--body-top) - 25px) var(--body-inline) var(--body-bottom);
    }

    .modal-actions {
        display: flex;
        flex: 0 0 auto;
        justify-content: flex-end;
        gap: 6px;
        padding: 0 8px 8px;
    }
</style>
