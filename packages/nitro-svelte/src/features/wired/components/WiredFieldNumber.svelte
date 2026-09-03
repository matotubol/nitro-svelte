<script lang="ts">
    import type { WiredField as WiredFieldSchema } from '../vocabulary';
    import WiredField from './WiredField.svelte';

    type Props = {
        field: WiredFieldSchema;
        value: unknown;
        onchange: (value: number | undefined) => void;
    };

    const { field, value, onchange }: Props = $props();

    /*
     * A number the server publishes bounds for. Duration is milliseconds on the wire and
     * seconds on screen, which is the whole of what makes it its own field kind.
     */
    const SECOND = 1000;

    const asMilliseconds = $derived(field.kind === 'Duration');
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

<WiredField {field}>
    {#snippet children(label: string)}
        <div class="row">
            <input
                class="nitro-field"
                type="number"
                aria-label={label}
                step={field.kind === 'Int' ? 1 : 'any'}
                min={field.min === undefined
                    ? undefined
                    : asMilliseconds
                      ? field.min / SECOND
                      : field.min}
                max={field.max === undefined
                    ? undefined
                    : asMilliseconds
                      ? field.max / SECOND
                      : field.max}
                value={shown}
                oninput={event => emit(event.currentTarget.value)}
            />
            {#if asMilliseconds}<span class="unit">seconds</span>{/if}
        </div>
    {/snippet}
</WiredField>

<style>
    .row {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .unit {
        flex: none;
        color: rgb(255 255 255 / 0.5);
        font-size: 11px;
    }
</style>
