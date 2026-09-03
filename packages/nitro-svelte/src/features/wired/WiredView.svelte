<script lang="ts">
    import { on } from 'svelte/events';

    import { i18n } from '#base/core/i18n.state.svelte';
    import { room } from '#base/core/room/room.state.svelte';
    import { roomPick } from '#base/core/room/roomPick.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';

    import WiredBoard from './board/WiredBoard.svelte';
    import WiredChooser from './chooser/WiredChooser.svelte';
    import WiredNodeModal from './modal/WiredNodeModal.svelte';
    import WiredProgramModal from './modal/WiredProgramModal.svelte';
    import WiredPickStrip from './programs/WiredPickStrip.svelte';
    import WiredProgramTabs from './programs/WiredProgramTabs.svelte';
    import WiredReadOnly from './programs/WiredReadOnly.svelte';
    import WiredSaveStrip from './programs/WiredSaveStrip.svelte';
    import { wired } from './wired.state.svelte';
    import { wiredEditorHandler } from './wiredEditor.handler.svelte';

    /*
     * The wired editor: a band over the bottom of the canvas (D-E1), never a resize of the
     * stage. Its window-lifetime packet bridge registers here; the two unasked-for packets
     * are in features/background. While the room is being asked to point at something the
     * band gives way to a one-line strip, and everything under it stays mounted (D-E3).
     */
    wiredEditorHandler();

    let innerHeight = $state(0);

    const height = $derived(wired.heightFor(innerHeight));
    const open = $derived(wired.open);
    const dialog = $derived(wired.dialog);
    const activeRow = $derived(wired.programs.find(row => row.id === open?.id));

    // Programs belong to the room, so they are asked for per room; the band is opened
    // from the toolbar, which cannot know whether the room ever answered.
    $effect(() => {
        if (!room.isInRoom || wired.hasListed) return;

        wired.refresh();
    });

    // the chat input lifts itself over the band by this much
    $effect(() => {
        windows.setBottomInset(roomPick.isPicking ? 0 : height);

        return () => windows.setBottomInset(0);
    });

    $effect(() => {
        wired.restoreHeight();
    });

    // Pointer-capture drag on the top edge: move/up live on the handle and come off on
    // release, so a band that closes mid-drag takes its listeners with it.
    const startResize = (event: PointerEvent) => {
        if (event.button !== 0) return;

        const handle = event.currentTarget as HTMLElement;
        const pointerId = event.pointerId;
        const startY = event.clientY;
        const startHeight = height;

        handle.setPointerCapture(pointerId);

        const move = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            // the band hangs from the bottom, so dragging up makes it taller
            wired.setHeight(startHeight + (startY - e.clientY));
        };

        const stop = (e: PointerEvent) => {
            if (e.pointerId !== pointerId) return;

            wired.setHeight(height);
            offMove();
            offUp();
            offCancel();
        };

        const offMove = on(handle, 'pointermove', move);
        const offUp = on(handle, 'pointerup', stop);
        const offCancel = on(handle, 'pointercancel', stop);
    };

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;

        if (roomPick.isPicking) roomPick.cancel();
    };
</script>

<svelte:window bind:innerHeight onkeydown={onKeyDown} />

{#if roomPick.isPicking}
    <WiredPickStrip />
{/if}

<section
    class="wired-band"
    hidden={roomPick.isPicking}
    style:height="{height}px"
    style:z-index={windows.zIndexOf('wired')}
    aria-label={i18n.t('wired.title', 'Wired')}
    onpointerdowncapture={() => windows.bringToFront('wired')}
>
    <div
        class="wired-resize"
        role="separator"
        aria-orientation="horizontal"
        aria-label={i18n.t('wired.resize', 'Resize')}
        onpointerdown={startResize}
    ></div>

    <header class="wired-header">
        <span class="wired-title">{i18n.t('wired.title', 'Wired')}</span>

        {#if activeRow}
            <label class="wired-switch">
                <input
                    type="checkbox"
                    checked={activeRow.enabled}
                    onchange={event => wired.setEnabled(activeRow.id, event.currentTarget.checked)}
                />
                <span>{activeRow.enabled ? i18n.t('wired.on', 'on') : i18n.t('wired.off', 'off')}</span>
            </label>
        {/if}

        <span class="wired-spacer"></span>

        <WiredSaveStrip />

        <button
            type="button"
            class="wired-close"
            aria-label={i18n.t('generic.close', 'Close')}
            onclick={() => windows.hide('wired')}
        >
            ✕
        </button>
    </header>

    {#if !room.isInRoom}
        <p class="wired-empty">{i18n.t('wired.notinroom', 'Enter a room to edit its wired.')}</p>
    {:else if wired.denied}
        <p class="wired-empty">{i18n.t('wired.denied', 'You need rights in this room to edit its wired.')}</p>
    {:else if wired.vocabularyRefused}
        <p class="wired-empty">{i18n.t('wired.vocabulary.refused', 'This client cannot read what the server offers. Update the client.')}</p>
    {:else}
        <WiredProgramTabs />

        <div class="wired-body">
            {#if open?.readOnly}
                <WiredReadOnly readOnly={open.readOnly} />
            {:else if open?.program}
                <WiredBoard />
            {:else if wired.hasListed && wired.vocabulary}
                <div class="wired-start">
                    <button type="button" class="nitro-button nitro-button-primary" onclick={() => wired.createProgram()}>
                        {i18n.t('wired.program.new', 'New program')}
                    </button>
                </div>
            {/if}
        </div>

        {#if dialog?.kind === 'node'}
            {#key dialog.key}
                <WiredNodeModal nodeKey={dialog.key} isNew={dialog.isNew} />
            {/key}
        {:else if dialog?.kind === 'chooser'}
            <WiredChooser placement={dialog.placement} family={dialog.family} />
        {:else if dialog?.kind === 'program'}
            <WiredProgramModal />
        {/if}
    {/if}
</section>

<style>
    .wired-band {
        position: absolute;
        right: 0;
        bottom: var(--spacing-toolbar-h);
        left: 0;
        display: flex;
        flex-direction: column;
        border-top: 1px solid rgb(0 0 0 / 0.5);
        background: rgb(38 37 34 / 0.98);
        color: #ffffff;
        font-size: 11px;
        box-shadow: 0 -6px 18px rgb(0 0 0 / 0.35);
        pointer-events: auto;
    }

    .wired-resize {
        position: absolute;
        top: -3px;
        right: 0;
        left: 0;
        z-index: 1;
        height: 6px;
        cursor: row-resize;
        touch-action: none;
    }

    .wired-header {
        display: flex;
        flex: none;
        align-items: center;
        gap: 10px;
        height: 28px;
        padding: 0 8px;
        border-bottom: 1px solid rgb(0 0 0 / 0.35);
        background: rgb(0 0 0 / 0.2);
    }

    .wired-title {
        font-size: 12px;
        font-weight: 700;
    }

    .wired-switch {
        display: flex;
        align-items: center;
        gap: 4px;
        cursor: pointer;
    }

    .wired-switch input {
        width: 26px;
        height: 14px;
        margin: 0;
        border: 1px solid rgb(0 0 0 / 0.5);
        border-radius: 7px;
        background: rgb(255 255 255 / 0.15);
        cursor: pointer;
        appearance: none;
        position: relative;
    }

    .wired-switch input::after {
        content: '';
        position: absolute;
        top: 1px;
        left: 1px;
        width: 10px;
        height: 10px;
        border-radius: 5px;
        background: #ffffff;
        transition: left 0.1s;
    }

    .wired-switch input:checked {
        background: #4b8c2e;
    }

    .wired-switch input:checked::after {
        left: 13px;
    }

    .wired-spacer {
        flex: 1 1 auto;
    }

    .wired-close {
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.7);
        cursor: pointer;
    }

    .wired-close:hover {
        color: #ffffff;
    }

    .wired-body {
        position: relative;
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-direction: column;
    }

    .wired-empty {
        margin: 0;
        padding: 24px;
        color: rgb(255 255 255 / 0.55);
        text-align: center;
    }

    .wired-start {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        justify-content: center;
    }
</style>
