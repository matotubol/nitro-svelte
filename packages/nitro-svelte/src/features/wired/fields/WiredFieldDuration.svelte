<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';

    /* Seconds with a half-second step, the way Habbo says it; the config holds milliseconds (C4). */
    type Props = {
        value: unknown;
        min: number | undefined;
        max: number | undefined;
        onchange: (value: number) => void;
    };

    const { value, min, max, onchange }: Props = $props();

    const current = $derived(typeof value === 'number' ? value / 1000 : 0);
    const lowest = $derived(min === undefined ? 0 : min / 1000);
    const highest = $derived(max === undefined ? 60 : max / 1000);

    const read = (raw: string) => {
        const parsed = Number(raw);

        if (!Number.isFinite(parsed)) return;

        onchange(Math.round(Math.min(highest, Math.max(lowest, parsed)) * 1000));
    };
</script>

<div class="duration">
    <input
        type="range"
        min={lowest}
        max={highest}
        step="0.5"
        value={current}
        oninput={event => read(event.currentTarget.value)}
    />
    <input
        type="number"
        class="nitro-field box"
        min={lowest}
        max={highest}
        step="0.5"
        value={current}
        oninput={event => read(event.currentTarget.value)}
    />
    <span class="unit">{i18n.t('wired.seconds', 'seconds')}</span>
</div>

<style>
    .duration {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .duration input[type='range'] {
        flex: 1 1 auto;
        accent-color: #4b8c2e;
    }

    .box {
        width: 64px;
        flex: none;
    }

    .unit {
        color: rgb(255 255 255 / 0.55);
    }
</style>
