<script lang="ts">
    type Props = {
        label: string;
        value: unknown;
        /** which binding kinds the server accepts here; empty means any */
        kinds: readonly string[];
        onchange: (value: string) => void;
    };

    const { label, value, kinds, onchange }: Props = $props();

    /* A $name reference into the frame; the compiler is what finally rules on it. */
    const hint = $derived(kinds.length ? kinds.join(' | ') : '$name');
</script>

<label class="field">
    <span>{label}</span>
    <input
        type="text"
        placeholder={hint}
        value={typeof value === 'string' ? value : ''}
        oninput={event => onchange(event.currentTarget.value)}
    />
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
