<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    const colors = {
        happiness: { fill: '#009ac0', highlight: '#1fd1f2' },
        experience: { fill: '#8547be', highlight: '#a06ad2' },
        energy: { fill: '#5e9d00', highlight: '#8ac51e' },
        wellbeing: { fill: '#5e9d00', highlight: '#8ac51e' },
    } as const;
    const {
        kind,
        label,
        value,
        maximum,
        valueText,
    }: {
        kind: keyof typeof colors;
        label: string;
        value: number;
        maximum: number;
        valueText?: string;
    } = $props();
    const cap = $derived(Math.max(1, maximum));
    const bounded = $derived(Math.min(cap, Math.max(0, value)));
    const width = $derived(Math.floor((160 * bounded) / cap));
    const text = $derived(valueText ?? `${value}/${maximum}`);
</script>

<div class="relative h-[34px] min-w-0">
    <p class="ml-[10px] leading-[13px]">
        <FlashLabel
            text={label}
            textStyle="regular_advanced"
            onloadfont={loadFlashFont}
            color={0xffffff}
            truncate
        />
    </p>
    <div
        class="meter absolute top-[17px] left-[6px]"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuenow={bounded}
        aria-valuemax={cap}
        aria-valuetext={text}
    >
        <span
            class="fill"
            style:width="{width}px"
            style:--fill={colors[kind].fill}
            style:--highlight={colors[kind].highlight}
        ></span>
        <span class="absolute inset-0 text-center leading-[14px]"
            ><FlashLabel
                {text}
                textStyle="regular_advanced"
                onloadfont={loadFlashFont}
                color={0xffffff}
                center
                truncate
            /></span
        >
    </div>
    <img
        class="pixel-art pointer-events-none absolute top-4 left-0"
        src="/assets/flash/infostand/pets/{kind}.png"
        width="18"
        height="18"
        alt=""
    />
</div>

<style>
    .meter {
        width: 162px;
        height: 16px;
        overflow: hidden;
        border: 1px solid #dadada;
        background: #3a3a3a;
    }

    .fill {
        display: block;
        height: 100%;
        background: linear-gradient(var(--highlight) 0 4px, var(--fill) 4px);
    }
</style>
