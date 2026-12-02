<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    const {
        rarity = -1,
        serial = 0,
        series = 0,
        preview = false,
    }: {
        rarity?: number;
        serial?: number;
        series?: number;
        preview?: boolean;
    } = $props();
    const dir = '/assets/flash/inventory/';
</script>

{#snippet digits(value: number, width: number)}
    {#if value >= 0 && value <= 999999}
        {@const text = String(value)}
        {@const advance = text.length * 5 - (text.match(/1/g)?.length ?? 0)}
        <span
            class="absolute top-0 flex h-[5px]"
            style:left={Math.trunc((width - advance + 1) / 2) + 'px'}
        >
            {#each [...text] as digit, i (i)}
                {@const n = Number(digit)}
                <span
                    class="h-[5px] shrink-0 bg-[url('/assets/flash/inventory/unique_item_label_number_glyphs.png')]"
                    style:width={(n === 1 ? 4 : 5) + 'px'}
                    style:background-position={-(n * 5 - (n > 1 ? 1 : 0)) + 'px 0'}
                ></span>
            {/each}
        </span>
    {/if}
{/snippet}

{#if preview}
    {#if serial > 0}
        <span
            class="pixel-art pointer-events-none absolute top-[4px] left-[119px] size-10"
            role="img"
            aria-label={serial + ' / ' + series}
        >
            <img
                src={dir + 'unique_item_large_tile_upright.png'}
                alt=""
                class="absolute top-0 left-[5px] size-[30px]"
            />
            <span class="absolute top-[16px] left-[10px] h-[5px] w-5 overflow-hidden"
                >{@render digits(serial, 20)}</span
            >
            <span class="absolute top-[23px] left-[10px] h-[5px] w-5 overflow-hidden"
                >{@render digits(series, 20)}</span
            >
        </span>
    {/if}
    {#if rarity >= 0}
        <span
            class="pixel-art pointer-events-none absolute top-[5px] left-[121px] h-[28px] w-[36px] bg-[url('/assets/flash/inventory/rarity-level.png')]"
        >
            <span class="absolute inset-x-0 top-[5px] h-[17px]"
                ><FlashLabel
                    text={String(rarity)}
                    textStyle="u_bold"
                    color={0x333300}
                    center
                    topAligned
                    onloadfont={loadFlashFont}
                /></span
            >
        </span>
    {/if}
{:else if serial > 0 || rarity >= 0}
    <span
        class="pixel-art pointer-events-none absolute top-[3px] left-[3px] size-9"
        role="img"
        aria-label={String(rarity >= 0 ? rarity : serial)}
    >
        {#if serial > 0}
            <span
                class="absolute top-[28px] left-px h-[7px] w-[34px] bg-[url('/assets/flash/inventory/unique_item_label_plaque_metal.png')]"
            ></span>
            <img
                src={dir + 'unique_item_label_plaque_border.png'}
                alt=""
                class="absolute top-[27px] left-0"
            />
            <span
                class="absolute top-[29px] left-[6px] h-[5px] w-[24px] overflow-hidden"
                >{@render digits(serial, 24)}</span
            >
            <img
                src={dir + 'unique_item_label_studs.png'}
                alt=""
                class="absolute top-[27px] left-0"
            />
            <img
                src={dir + 'unique_item_label_glass_shine.png'}
                alt=""
                class="absolute inset-0"
            />
        {/if}
        {#if rarity >= 0}
            <img
                src={dir + 'rarity_item_rarity_item_plaque.png'}
                alt=""
                class="absolute top-[27px] left-0"
            />
            <span
                class="absolute top-[29px] left-[6px] h-[5px] w-[24px] overflow-hidden"
                >{@render digits(rarity, 24)}</span
            >
        {/if}
    </span>
{/if}
