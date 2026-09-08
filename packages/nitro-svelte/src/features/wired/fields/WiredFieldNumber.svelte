<script lang="ts">
    /* A slider beside the number when both bounds are published, a bare number box otherwise (C4). */
    type Props = {
        value: unknown;
        kind: 'Int' | 'Decimal';
        min: number | undefined;
        max: number | undefined;
        onchange: (value: number | undefined) => void;
    };

    const { value, kind, min, max, onchange }: Props = $props();

    const current = $derived(typeof value === 'number' ? value : undefined);
    const step = $derived(kind === 'Int' ? 1 : 0.1);
    const bounded = $derived(min !== undefined && max !== undefined);

    const read = (raw: string) => {
        if (raw === '') {
            onchange(undefined);

            return;
        }

        const parsed = Number(raw);

        if (!Number.isFinite(parsed)) return;

        onchange(kind === 'Int' ? Math.round(parsed) : parsed);
    };
</script>

<div class="number">
    {#if bounded}
        <input
            type="range"
            {min}
            {max}
            {step}
            value={current ?? min}
            oninput={event => read(event.currentTarget.value)}
        />
    {/if}
    <input
        type="number"
        class="nitro-field box"
        {min}
        {max}
        {step}
        value={current ?? ''}
        oninput={event => read(event.currentTarget.value)}
    />
</div>

<style>
    .number {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .number input[type='range'] {
        flex: 1 1 auto;
        accent-color: #4b8c2e;
    }

    .box {
        width: 72px;
        flex: none;
    }
</style>
