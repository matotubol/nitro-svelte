<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import type { WiredDialog } from '../wired.state.svelte';
    import { wired } from '../wired.state.svelte';

    /*
     * The program's own dialog, reached by clicking its tab again: its name, and the one
     * way to delete it. A program never saved yet is named here first.
     */
    type Props = {
        dialog: Extract<WiredDialog, { kind: 'program' }>;
        x: number;
        y: number;
    };

    const { dialog, x, y }: Props = $props();

    const open = $derived(wired.open);

    let name = $state(wired.open?.program?.name ?? '');
    let field = $state<HTMLInputElement>();

    $effect(() => {
        field?.focus();
        field?.select();
    });

    const save = () => {
        wired.rename(name);
        wired.closeDialog(dialog.instance);
    };

    const remove = () => {
        if (open) wired.deleteProgram(open.id);
    };
</script>

{#if open}
    <FloatingPanel
        id="wired"
        instance={dialog.instance}
        title={i18n.t('wired.program.title', 'Program')}
        initialX={x}
        initialY={y}
        width={300}
        onclose={() => wired.closeDialog(dialog.instance)}
    >
        <div class="dialog">
            <label class="name">
                <span class="nitro-label">{i18n.t('wired.program.name', 'Name')}</span>
                <input
                    bind:this={field}
                    bind:value={name}
                    type="text"
                    class="nitro-field"
                    maxlength="64"
                    onkeydown={event => {
                        if (event.key === 'Enter') save();
                    }}
                />
            </label>

            <div class="actions">
                <button type="button" class="nitro-button quiet" onclick={remove}>
                    {i18n.t('generic.delete', 'Delete')}
                </button>
                <span class="spacer"></span>
                <button
                    type="button"
                    class="nitro-button"
                    onclick={() => wired.closeDialog(dialog.instance)}
                >
                    {i18n.t('generic.cancel', 'Cancel')}
                </button>
                <button
                    type="button"
                    class="nitro-button nitro-button-primary"
                    disabled={!name.trim()}
                    onclick={save}
                >
                    {i18n.t('generic.save', 'Save')}
                </button>
            </div>
        </div>
    </FloatingPanel>
{/if}

<style>
    .dialog {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 12px;
    }

    .name {
        display: block;
    }

    .actions {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .spacer {
        flex: 1 1 auto;
    }

    .quiet {
        background: transparent;
    }
</style>
