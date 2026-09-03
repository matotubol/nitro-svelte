<script lang="ts">
    import { WiredProgramState } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    let draftName = $state('');

    const STATE_LABELS: Record<WiredProgramState, string> = {
        [WiredProgramState.Ok]: 'ok',
        [WiredProgramState.Refused]: 'refused',
        [WiredProgramState.BreakerOpen]: 'breaker open',
        [WiredProgramState.Disabled]: 'disabled',
    };

    const create = () => {
        const name = draftName.trim();

        if (!name) return;

        wired.createProgram(name);
        draftName = '';
    };
</script>

<section class="programs">
    <h3>{i18n.t('wired.programs', 'Programs')}</h3>

    {#if !wired.programs.length}
        <p class="muted">{i18n.t('wired.programs.none', 'This room has none yet.')}</p>
    {/if}

    <ul>
        {#each wired.programs as program (program.id)}
            <li>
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
                            wired.setEnabled(program.id, event.currentTarget.checked)}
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

    <div class="create">
        <input
            type="text"
            bind:value={draftName}
            placeholder={i18n.t('wired.program.newname', 'New program name')}
        />
        <button type="button" onclick={create}>
            {i18n.t('wired.program.new', 'Add')}
        </button>
    </div>
</section>

<style>
    .programs {
        flex: none;
    }

    h3 {
        margin: 0 0 4px;
        font-size: 12px;
        font-weight: 700;
    }

    .muted {
        margin: 0;
        opacity: 0.6;
    }

    ul {
        display: flex;
        margin: 0;
        flex-direction: column;
        gap: 2px;
        padding: 0;
        list-style: none;
    }

    li {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .name {
        flex: 1 1 auto;
        overflow: hidden;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
        cursor: pointer;
    }

    .state {
        flex: none;
        opacity: 0.6;
    }

    .state[data-state='1'],
    .state[data-state='2'] {
        color: #ff8a80;
        opacity: 1;
    }

    .enabled {
        display: flex;
        flex: none;
        align-items: center;
        gap: 2px;
    }

    .remove {
        flex: none;
        padding: 0 4px;
        border: 0;
        background: transparent;
        color: inherit;
        cursor: pointer;
    }

    .create {
        display: flex;
        margin-top: 6px;
        gap: 4px;
    }

    .create input {
        min-width: 0;
        flex: 1 1 auto;
        padding: 2px 4px;
        border: 1px solid var(--color-neutral-600);
        border-radius: 3px;
        background: var(--color-neutral-900);
        color: white;
    }

    .create button {
        flex: none;
        padding: 2px 8px;
        border: 0;
        border-radius: 3px;
        background: var(--color-neutral-700);
        color: white;
        cursor: pointer;
    }
</style>
