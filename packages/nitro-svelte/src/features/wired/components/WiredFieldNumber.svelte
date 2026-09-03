<script lang="ts">
    type Props = {
        label: string;
        value: unknown;
        /** Int, Decimal or Duration — the three differ only in step and unit */
        kind: 'Int' | 'Decimal' | 'Duration';
        min: number | undefined;
        max: number | undefined;
        onchange: (value: number | undefined) => void;
    };

    const { label, value, kind, min, max, onchange }: Props = $props();

    /*
     * A number the server publishes bounds for. Duration is milliseconds on the wire and
     * seconds on screen, which is the whole of what makes it its own field kind.
     */
    const SECOND = 1000;

    const asMilliseconds = $derived(kind === 'Duration');
    const shown = $derived(
        typeof value === 'number' ? (asMilliseconds ? value / SECOND : value) : '',
    );

    const emit = (raw: string) => {
        if (raw === '') {
            onchange(undefined);

            return;
        }

        const parsed = Number(raw);

        if (!Number.isFinite(parsed)) return;

        onchange(asMilliseconds ? Math.round(parsed * SECOND) : parsed);
    };
</script>

<label class="field">
    <span
        >{label}{#if asMilliseconds}&nbsp;(s){/if}</span
    >
    <input
        type="number"
        step={kind === 'Int' ? 1 : 'any'}
        min={min === undefined ? undefined : asMilliseconds ? min / SECOND : min}
        max={max === undefined ? undefined : asMilliseconds ? max / SECOND : max}
        value={shown}
        oninput={event => emit(event.currentTarget.value)}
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
