<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import ModalDialog from '#base/ui/ModalDialog.svelte';

    import { wired } from '../wired.state.svelte';

    /*
     * The program's own dialog, reached by clicking its tab again: its name, and the one
     * way to delete it. A program never saved yet is named here first.
     */
    const open = $derived(wired.open);

    let name = $state(wired.open?.program?.name ?? '');
    let field = $state<HTMLInputElement>();

    $effect(() => {
        field?.focus();
        field?.select();
    });

    const save = () => {
        wired.rename(name);
        wired.closeDialog();
    };

    const remove = () => {
        if (open) wired.deleteProgram(open.id);
    };
</script>

{#if open}
    <ModalDialog title={i18n.t('wired.program.title', 'Program')} width={300} onclose={() => wired.closeDialog()}>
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

        {#snippet actions()}
            <button type="button" class="nitro-button quiet" onclick={remove}>
                {i18n.t('generic.delete', 'Delete')}
            </button>
            <span class="spacer"></span>
            <button type="button" class="nitro-button" onclick={() => wired.closeDialog()}>
                {i18n.t('generic.cancel', 'Cancel')}
            </button>
            <button type="button" class="nitro-button nitro-button-primary" disabled={!name.trim()} onclick={save}>
                {i18n.t('generic.save', 'Save')}
            </button>
        {/snippet}
    </ModalDialog>
{/if}

<style>
    .name {
        display: block;
    }

    .spacer {
        flex: 1 1 auto;
    }

    .quiet {
        background: transparent;
    }
</style>
