<script lang="ts">
    import {
        WiredSubjectKind,
        WiredValueType,
        WiredVariableScope,
    } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /*
     * The room's declared variables and what its room-scoped names hold. Writing a value
     * here is dev tooling — the room re-checks the rights on every one of them.
     */
    let draftName = $state('');

    const SCOPE_LABELS: Record<WiredVariableScope, string> = {
        [WiredVariableScope.Room]: 'room',
        [WiredVariableScope.Program]: 'program',
        [WiredVariableScope.Entity]: 'per subject',
    };

    const define = () => {
        const name = draftName.trim();

        if (!name) return;

        // an integer room counter is what nearly every program starts with; the type and
        // scope are the server's to validate, and a wrong guess is answered, not silent
        wired.defineVariable({
            name,
            displayName: name,
            scope: WiredVariableScope.Room,
            valueType: WiredValueType.Integer,
            persistent: false,
            defaultJson: '0',
        });

        draftName = '';
    };
</script>

<section class="variables">
    <h3>{i18n.t('wired.variables', 'Variables')}</h3>

    <ul>
        {#each wired.variables as variable (variable.name)}
            <li>
                <span class="name">{variable.displayName}</span>
                <span class="scope">{SCOPE_LABELS[variable.scope]}</span>
                {#if variable.scope === WiredVariableScope.Room}
                    <input
                        type="text"
                        value={variable.valueJson ?? variable.defaultJson}
                        onchange={event =>
                            wired.setVariable(
                                variable.name,
                                WiredSubjectKind.None,
                                0,
                                event.currentTarget.value,
                            )}
                    />
                {/if}
                <button
                    type="button"
                    aria-label={i18n.t('wired.variable.delete', 'Delete')}
                    onclick={() => wired.deleteVariable(variable.name)}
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
            placeholder={i18n.t('wired.variable.newname', 'New variable name')}
        />
        <button type="button" onclick={define}>
            {i18n.t('wired.variable.new', 'Add')}
        </button>
    </div>
</section>

<style>
    .variables {
        flex: none;
    }

    h3 {
        margin: 0 0 4px;
        font-size: 12px;
        font-weight: 700;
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
        gap: 4px;
    }

    .name {
        flex: 1 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .scope {
        flex: none;
        opacity: 0.6;
    }

    li input {
        width: 70px;
        flex: none;
    }

    li button {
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
    }

    input {
        padding: 1px 4px;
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
