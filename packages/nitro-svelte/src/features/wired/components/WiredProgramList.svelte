<script lang="ts">
    import { WiredProgramState } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    let draftName = $state('');

    /* What the room says about a program, in the author's words rather than the enum's. */
    const STATE_LABELS: Record<WiredProgramState, string> = {
        [WiredProgramState.Ok]: i18n.t('wired.state.ok', 'running'),
        [WiredProgramState.Refused]: i18n.t('wired.state.refused', 'refused'),
        [WiredProgramState.BreakerOpen]: i18n.t('wired.state.breaker', 'breaker open'),
        [WiredProgramState.Disabled]: i18n.t('wired.state.disabled', 'off'),
    };

    const create = () => {
        const name = draftName.trim();

        if (!name) return;

        wired.createProgram(name);
        draftName = '';
    };
</script>

<section class="programs">
    <header class="section-head">
        <span class="caption">{i18n.t('wired.programs', 'Programs')}</span>
    </header>

    <div class="frame">
        {#if !wired.programs.length}
            <p class="muted">
                {i18n.t('wired.programs.none', 'This room has none yet.')}
            </p>
        {/if}

        <ul>
            {#each wired.programs as program, index (program.id)}
                <li class:tinted={index % 2 === 0}>
                    <button
                        type="button"
                        class="name"
                        onclick={() => wired.openProgram(program.id)}
                    >
                        {program.name}
                    </button>
                    <span class="state" data-state={program.state}>
                        {STATE_LABELS[program.state]}
                    </span>
                    <label class="enabled">
                        <input
                            type="checkbox"
                            checked={program.enabled}
                            onchange={event =>
                                wired.setEnabled(
                                    program.id,
                                    event.currentTarget.checked,
                                )}
                        />
                        {i18n.t('wired.program.enabled', 'On')}
                    </label>
                    <button
                        type="button"
                        class="remove"
                        aria-label={i18n.t('wired.program.delete', 'Delete')}
                        onclick={() => wired.deleteProgram(program.id)}
                    >
                        &times;
                    </button>
                </li>
            {/each}
        </ul>
    </div>

    <div class="create">
        <input
            class="nitro-field"
            type="text"
            bind:value={draftName}
            placeholder={i18n.t('wired.program.newname', 'New program name')}
        />
        <button
            type="button"
            class="nitro-button nitro-button-primary"
            onclick={create}
        >
            {i18n.t('wired.program.new', 'Add')}
        </button>
    </div>
</section>

<style>
    .programs {
        display: flex;
        flex: none;
        flex-direction: column;
        gap: 4px;
    }

    .section-head {
        display: flex;
        align-items: center;
        padding: 2px 2px 2px 0;
    }

    .caption {
        min-width: 0;
        flex: 1 1 auto;
        color: rgb(255 255 255 / 0.85);
        font-size: 11px;
        font-weight: 700;
    }

    /* the inset surface every list in this client sits on */
    .frame {
        padding: 3px 2px;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
    }

    .muted {
        margin: 0;
        padding: 8px 4px;
        color: rgb(255 255 255 / 0.45);
        font-size: 11px;
        text-align: center;
    }

    ul {
        display: flex;
        margin: 0;
        flex-direction: column;
        gap: 1px;
        padding: 0;
        list-style: none;
    }

    li {
        display: flex;
        height: 20px;
        align-items: center;
        gap: 6px;
        padding: 0 4px;
        border-radius: 2px;
    }

    li.tinted {
        background: rgb(255 255 255 / 0.06);
    }

    li:hover {
        background: rgb(255 255 255 / 0.14);
    }

    .name {
        min-width: 0;
        flex: 1 1 auto;
        overflow: hidden;
        padding: 0;
        border: 0;
        background: transparent;
        color: #ffffff;
        cursor: pointer;
        font-size: 11px;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .state {
        flex: none;
        color: rgb(255 255 255 / 0.5);
        font-size: 10px;
    }

    .state[data-state='1'],
    .state[data-state='2'] {
        color: #ff8a80;
    }

    .enabled {
        display: flex;
        flex: none;
        align-items: center;
        gap: 3px;
        font-size: 10px;
    }

    .remove {
        display: flex;
        flex: none;
        align-items: center;
        padding: 0 2px;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
        opacity: 0.55;
    }

    .remove:hover {
        opacity: 1;
    }

    .create {
        display: flex;
        flex: none;
        gap: 4px;
    }

    .create :global(input) {
        min-width: 0;
        flex: 1 1 auto;
    }

    .create :global(button) {
        flex: none;
    }
</style>
