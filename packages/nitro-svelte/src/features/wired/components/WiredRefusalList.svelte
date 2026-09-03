<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /*
     * Everything the compiler will not accept, all of it at once — the server refuses a
     * whole document rather than one problem at a time, so an author fixes them together.
     */
    const refusals = $derived(wired.refusals);
</script>

{#if refusals.length}
    <ul class="refusals">
        {#each refusals as refusal, index (index)}
            <li>
                {#if refusal.nodeKey}<b>{refusal.nodeKey}</b>{/if}
                {refusal.message}
            </li>
        {/each}
    </ul>
{:else if wired.saveState === 'saved'}
    <p class="saved">{i18n.t('wired.saved', 'Saved.')}</p>
{/if}

<style>
    .refusals {
        display: flex;
        margin: 0;
        flex: none;
        flex-direction: column;
        gap: 2px;
        padding: 4px 6px;
        border-radius: 3px;
        background: rgb(255 138 128 / 15%);
        list-style: none;
    }

    .saved {
        margin: 0;
        color: #8bc34a;
    }
</style>
