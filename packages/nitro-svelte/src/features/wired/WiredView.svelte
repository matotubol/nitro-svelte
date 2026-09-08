<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { room } from '#base/features/room/api';
    import { roomPick } from '#base/features/room/api';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import WiredChooser from './chooser/WiredChooser.svelte';
    import WiredFurniDialog from './dialogs/WiredFurniDialog.svelte';
    import WiredNodeDialog from './dialogs/WiredNodeDialog.svelte';
    import WiredProgramDialog from './dialogs/WiredProgramDialog.svelte';
    import WiredProgramTabs from './programs/WiredProgramTabs.svelte';
    import WiredReadOnly from './programs/WiredReadOnly.svelte';
    import WiredSaveStrip from './programs/WiredSaveStrip.svelte';
    import WiredScript from './script/WiredScript.svelte';
    import { wired } from './wired.state.svelte';
    import { registerWiredWindowHandlers } from './handlers/register.svelte';

    /*
     * The wired editor: a floating, resizable window over the room (D-E31) holding one
     * program's script (D-E30), and beside it as many panels as the author opens — a
     * block's dialog, the chooser, the program's own, the roles panel. Its window-lifetime
     * packet bridge registers here; the two unasked-for packets are in app/session/registerSession.
     * The room is one of the editor's inputs (D-E40): whichever dialog's field is armed,
     * the room lights what it holds and its clicks land there, and nothing here ever hides
     * to make room for that.
     */
    registerWiredWindowHandlers();

    let innerWidth = $state(0);
    let innerHeight = $state(0);

    const size = $derived(wired.windowSizeFor(innerWidth, innerHeight));
    const open = $derived(wired.open);
    const activeRow = $derived(wired.programs.find(row => row.id === open?.id));

    const DIALOG_WIDTH = 400;
    const DIALOG_HEIGHT = 420;
    const STAGGER = 28;

    /** Dialogs open at the screen's centre, each a step down and right from the one before. */
    const dialogX = (index: number): number =>
        Math.max(8, Math.round((innerWidth - DIALOG_WIDTH) / 2) + index * STAGGER);
    const dialogY = (index: number): number =>
        Math.max(8, Math.round((innerHeight - DIALOG_HEIGHT) / 2) + index * STAGGER);

    // Programs belong to the room, so they are asked for per room; the window is opened
    // from the toolbar, which cannot know whether the room ever answered.
    $effect(() => {
        if (!room.isInRoom || wired.hasListed) return;

        wired.refresh();
    });

    $effect(() => {
        wired.restoreWindowSize();
    });

    // The room follows the armed field for as long as the editor is open: every change to
    // the plan re-arms in place (the room only touches what changed), and the window going
    // away is the one teardown — so a keystroke in a draft never darkens and relights the room.
    $effect(() => {
        const stage = room.stage;
        const plan = wired.pickPlan;

        if (!stage || !plan) {
            roomPick.disarm();

            return;
        }

        roomPick.arm(stage, plan, (field, click) => wired.pickClicked(field, click));
    });

    $effect(() => () => roomPick.disarm());

    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;

        if (wired.armed) wired.disarm();
    };
</script>

<svelte:window bind:innerWidth bind:innerHeight onkeydown={onKeyDown} />

<FloatingPanel
    id="wired"
    title={i18n.t('wired.title', 'Wired')}
    initialX={12}
    initialY={12}
    width={size.width}
    height={size.height}
    resizable
    minWidth={360}
    minHeight={260}
    onresize={(width: number, height: number) => wired.setWindowSize(width, height)}
>
    {#snippet controls()}
        {#if activeRow}
            <label class="wired-switch">
                <input
                    type="checkbox"
                    checked={activeRow.enabled}
                    onchange={event =>
                        wired.setEnabled(activeRow.id, event.currentTarget.checked)}
                />
                <span
                    >{activeRow.enabled
                        ? i18n.t('wired.on', 'on')
                        : i18n.t('wired.off', 'off')}</span
                >
            </label>
        {/if}
        <button
            type="button"
            class="wired-roles"
            onclick={() => wired.openRolesDialog()}
        >
            {i18n.t('wired.roles', 'Roles')}
        </button>
        <WiredSaveStrip />
    {/snippet}

    {#if !room.isInRoom}
        <p class="wired-empty">
            {i18n.t('wired.notinroom', 'Enter a room to edit its wired.')}
        </p>
    {:else if wired.denied}
        <p class="wired-empty">
            {i18n.t('wired.denied', 'You need rights in this room to edit its wired.')}
        </p>
    {:else if wired.vocabularyRefused}
        <p class="wired-empty">
            {i18n.t(
                'wired.vocabulary.refused',
                'This client cannot read what the server offers. Update the client.',
            )}
        </p>
    {:else}
        <WiredProgramTabs />

        <div class="wired-body">
            {#if open?.readOnly}
                <WiredReadOnly readOnly={open.readOnly} />
            {:else if open?.program}
                <WiredScript program={open.program} />
            {:else if wired.hasListed && wired.vocabulary}
                <div class="wired-start">
                    <button
                        type="button"
                        class="nitro-button nitro-button-primary"
                        onclick={() => wired.createProgram()}
                    >
                        {i18n.t('wired.program.new', 'New program')}
                    </button>
                </div>
            {/if}
        </div>
    {/if}
</FloatingPanel>

{#each wired.dialogs as dialog, index (dialog.instance)}
    {#if dialog.kind === 'node'}
        <WiredNodeDialog {dialog} x={dialogX(index)} y={dialogY(index)} />
    {:else if dialog.kind === 'chooser'}
        <WiredChooser {dialog} x={dialogX(index)} y={dialogY(index)} />
    {:else if dialog.kind === 'furni'}
        <WiredFurniDialog {dialog} x={dialogX(index)} y={dialogY(index)} />
    {:else}
        <WiredProgramDialog {dialog} x={dialogX(index)} y={dialogY(index)} />
    {/if}
{/each}

<style>
    .wired-switch {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 11px;
        font-weight: 400;
        cursor: pointer;
    }

    .wired-switch input {
        position: relative;
        width: 26px;
        height: 14px;
        margin: 0;
        border: 1px solid rgb(0 0 0 / 0.5);
        border-radius: 7px;
        background: rgb(255 255 255 / 0.15);
        cursor: pointer;
        appearance: none;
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

    .wired-roles {
        padding: 1px 6px;
        border: 1px solid rgb(0 0 0 / 0.45);
        border-radius: 3px;
        background: rgb(255 255 255 / 0.1);
        color: inherit;
        font-size: 11px;
        font-weight: 400;
        cursor: pointer;
    }

    .wired-roles:hover {
        background: rgb(255 255 255 / 0.18);
    }

    .wired-body {
        position: relative;
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        flex-direction: column;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 0 3px 3px 3px;
        background: rgb(0 0 0 / 0.18);
        font-size: 11px;
    }

    .wired-empty {
        margin: 0;
        padding: 24px;
        color: rgb(255 255 255 / 0.55);
        font-size: 11px;
        text-align: center;
    }

    .wired-start {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        justify-content: center;
    }
</style>
