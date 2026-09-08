<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    import { wired } from '../wired.state.svelte';

    /* One of the room's defined variables by name; a room with none says so rather than offering a text box. */
    type Props = {
        value: unknown;
        onchange: (value: string) => void;
    };

    const { value, onchange }: Props = $props();

    const current = $derived(typeof value === 'string' ? value : '');
</script>

{#if wired.variables.length === 0 && !current}
    <span class="none"
        >{i18n.t('wired.variable.none', 'This room defines no variables yet')}</span
    >
{:else}
    <select
        class="nitro-field"
        value={current}
        onchange={event => onchange(event.currentTarget.value)}
    >
        {#if !wired.variables.some(row => row.name === current)}
            <option value={current}
                >{current || i18n.t('wired.binding.unset', 'none')}</option
            >
        {/if}
        {#each wired.variables as row (row.name)}
            <option value={row.name}>{row.displayName || row.name}</option>
        {/each}
    </select>
{/if}

<style>
    .none {
        color: rgb(255 255 255 / 0.5);
    }
</style>
