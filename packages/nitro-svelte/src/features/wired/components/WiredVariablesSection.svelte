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
        [WiredVariableScope.Room]: i18n.t('wired.scope.room', 'room'),
        [WiredVariableScope.Program]: i18n.t('wired.scope.program', 'program'),
        [WiredVariableScope.Entity]: i18n.t('wired.scope.entity', 'per subject'),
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
    <header class="section-head">
        <span class="caption">{i18n.t('wired.variables', 'Variables')}</span>
    </header>

    <div class="frame">
        {#if !wired.variables.length}
            <p class="muted">
                {i18n.t('wired.variables.none', 'This room declares none yet.')}
            </p>
        {/if}

        <ul>
            {#each wired.variables as variable, index (variable.name)}
                <li class:tinted={index % 2 === 0}>
                    <span class="name">{variable.displayName}</span>
                    <span class="scope">{SCOPE_LABELS[variable.scope]}</span>
                    {#if variable.scope === WiredVariableScope.Room}
                        <input
                            class="nitro-field value"
                            type="text"
                            aria-label={variable.displayName}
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
                        class="remove"
                        aria-label={i18n.t('wired.variable.delete', 'Delete')}
                        onclick={() => wired.deleteVariable(variable.name)}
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
            placeholder={i18n.t('wired.variable.newname', 'New variable name')}
        />
        <button type="button" class="nitro-button" onclick={define}>
            {i18n.t('wired.variable.new', 'Add')}
        </button>
    </div>
</section>

<style>
    .variables {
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
        align-items: center;
        gap: 4px;
        padding: 1px 4px;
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
        font-size: 11px;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .scope {
        flex: none;
        color: rgb(255 255 255 / 0.5);
        font-size: 10px;
    }

    .value {
        width: 72px;
        flex: none;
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
