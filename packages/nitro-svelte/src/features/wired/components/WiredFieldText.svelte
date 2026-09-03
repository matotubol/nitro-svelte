<script lang="ts">
    type Props = {
        label: string;
        value: unknown;
        /** the server's own length cap for this field, when it published one */
        max: number | undefined;
        onchange: (value: string) => void;
    };

    const { label, value, max, onchange }: Props = $props();
</script>

<label class="field">
    <span>{label}</span>
    <input
        type="text"
        maxlength={max}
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
