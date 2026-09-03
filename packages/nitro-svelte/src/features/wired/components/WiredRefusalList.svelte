<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /* Everything the compiler will not accept, each against the step it is about. */
    const refusals = $derived(wired.refusals);
</script>

{#if refusals.length}
    <ul class="refusals">
        {#each refusals as refusal (refusal.nodeKey + refusal.message)}
            <li><b>{refusal.nodeKey}</b>: {refusal.message}</li>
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
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(255 138 128 / 15%);
        font-size: 11px;
        line-height: 14px;
        list-style: none;
    }

    .saved {
        margin: 0;
        color: #8bc34a;
        font-size: 11px;
    }
</style>
