<script lang="ts">
    import { WiredSaveResult } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';
    import WiredRefusalList from './WiredRefusalList.svelte';
    import WiredSelectorsSection from './WiredSelectorsSection.svelte';
    import WiredStepList from './WiredStepList.svelte';

    const open = $derived(wired.open);
    const model = $derived(open?.model);

    const SAVE_MESSAGES: Partial<Record<WiredSaveResult, string>> = {
        [WiredSaveResult.VersionMismatch]:
            'Somebody else saved this since you opened it. Reopen it to pick up their version.',
        [WiredSaveResult.Denied]: 'You may not write wired in this room.',
        [WiredSaveResult.TooSoon]: 'That was too soon after the last save. Try again.',
        [WiredSaveResult.TooLarge]: 'This program is past what the room allows.',
        [WiredSaveResult.AlreadyExists]:
            'This room already has a program by that name.',
        [WiredSaveResult.InvalidName]: 'A program needs a name.',
        [WiredSaveResult.InvalidDocument]: 'The server could not read this document.',
        [WiredSaveResult.NotFound]: 'This room no longer has that program.',
        [WiredSaveResult.TooManyPrograms]:
            'This room already holds as many programs as it is allowed.',
    };

    const saveMessage = $derived(
        wired.saveResult !== undefined ? SAVE_MESSAGES[wired.saveResult] : undefined,
    );
</script>

{#if open}
    <header class="editor-head">
        <button type="button" class="back" onclick={() => wired.closeProgram()}>
            &lsaquo; {i18n.t('wired.back', 'Programs')}
        </button>
        <button
            type="button"
            class="nitro-button nitro-button-primary"
            disabled={!model || wired.saveState === 'saving'}
            onclick={() => wired.save()}
        >
            {wired.saveState === 'saving'
                ? i18n.t('wired.saving', 'Saving…')
                : i18n.t('wired.save', 'Save')}
            {#if open.dirty}*{/if}
        </button>
    </header>

    {#if wired.changedBy}
        <p class="notice">
            {i18n.t('wired.changed', 'Saved elsewhere by')}
            {wired.changedBy}.
            <button type="button" onclick={() => wired.openProgram(open.id)}>
                {i18n.t('wired.reload', 'Reload')}
            </button>
        </p>
    {/if}

    {#if saveMessage}
        <p class="notice">{saveMessage}</p>
    {/if}

    <WiredRefusalList />

    {#if model}
        <label class="name-row">
            <span class="nitro-label">{i18n.t('wired.program.name', 'Name')}</span>
            <input
                class="nitro-field"
                type="text"
                value={model.name}
                oninput={event => wired.rename(event.currentTarget.value)}
            />
        </label>

        <WiredStepList
            title={i18n.t('wired.triggers', 'When')}
            steps={model.triggers}
            kind="Trigger"
            into="triggers"
        />
        <WiredStepList
            title={i18n.t('wired.conditions', 'And all of these pass')}
            steps={model.conditions}
            kind="Condition"
            into="conditions"
        />
        <WiredSelectorsSection />
        <WiredStepList
            title={i18n.t('wired.steps', 'Then, in order')}
            steps={model.steps}
            kind="Effect"
            into="steps"
        />
    {:else}
        <p class="notice">
            {i18n.t('wired.notachain', 'This program is not a step list:')}
            {open.projectionRefusal}
        </p>
        <textarea class="raw" readonly value={open.rawDocument}></textarea>
    {/if}
{/if}

<style>
    .editor-head {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
    }

    .back {
        padding: 0 2px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.75);
        cursor: pointer;
        font-size: 11px;
    }

    .back:hover {
        color: #ffffff;
    }

    .notice {
        margin: 0;
        padding: 4px 6px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(255 138 128 / 15%);
        font-size: 11px;
        line-height: 14px;
    }

    .notice button {
        border: 0;
        background: transparent;
        color: #21c1e2;
        cursor: pointer;
        font-size: 11px;
        text-decoration: underline;
    }

    .name-row {
        display: block;
        flex: none;
    }

    .raw {
        flex: 1 1 auto;
        min-height: 200px;
        padding: 4px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.3);
        color: rgb(255 255 255 / 0.85);
        font-family: monospace;
        font-size: 11px;
    }
</style>
