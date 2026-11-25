<script lang="ts">
    const {
        color,
        label,
        selected,
        large = false,
        disabled = false,
        onclick,
    }: {
        color: string;
        label: string;
        selected: boolean;
        large?: boolean;
        disabled?: boolean;
        onclick: () => void;
    } = $props();
    const art = $derived(
        '/assets/flash/catalog/ctlg_clr_' + (large ? '40x32' : '27x22') + '_',
    );
</script>

<button
    type="button"
    class="pixel-art relative shrink-0"
    style:width={large ? '40px' : '27px'}
    style:height={large ? '32px' : '22px'}
    style:background-image={`url('${art}1.png')`}
    {disabled}
    title={label}
    aria-label={label}
    aria-pressed={selected}
    {onclick}
>
    <span
        class="absolute inset-0 bg-blend-multiply"
        style:background-color={color}
        style:background-image={`url('${art}2.png')`}
        style:mask-image={`url('${art}2.png')`}
    ></span>
    {#if selected}<img class="absolute inset-0" src={art + '3.png'} alt="" />{/if}
</button>
