<script lang="ts">
    type Props = {
        label: string;
        value: unknown;
        choices: readonly string[];
        required: boolean;
        onchange: (value: string | undefined) => void;
    };

    const { label, value, choices, required, onchange }: Props = $props();
</script>

<label class="field">
    <span>{label}</span>
    <select
        value={typeof value === 'string' ? value : ''}
        onchange={event => onchange(event.currentTarget.value || undefined)}
    >
        {#if !required}
            <option value=""></option>
        {/if}
        {#each choices as choice (choice)}
            <option value={choice}>{choice}</option>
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
