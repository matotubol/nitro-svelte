<script lang="ts">
    import { wired } from '../wired.state.svelte';

    type Props = {
        label: string;
        value: unknown;
        onchange: (value: string | undefined) => void;
    };

    const { label, value, onchange }: Props = $props();

    /* The room's own declared names — a variable the room does not have is a refusal. */
    const names = $derived(wired.variables.map(variable => variable.name));
</script>

<label class="field">
    <span>{label}</span>
    <select
        value={typeof value === 'string' ? value : ''}
        onchange={event => onchange(event.currentTarget.value || undefined)}
    >
        <option value=""></option>
        {#each names as name (name)}
            <option value={name}>{name}</option>
        {/each}
    </select>
</label>

<style>
    .field {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .field > span {
        flex: none;
        min-width: 84px;
        opacity: 0.75;
    }

    .field :global(input),
    .field :global(select) {
        min-width: 0;
        flex: 1 1 auto;
        padding: 1px 4px;
        border: 1px solid var(--color-neutral-600);
        border-radius: 3px;
        background: var(--color-neutral-900);
        color: white;
    }
</style>
