<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import type { Snippet } from 'svelte';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';

    const {
        title,
        kind = 'furniture',
        onclose,
        children,
    }: {
        title: string;
        kind?: 'player' | 'furniture' | 'pet' | 'bot';
        onclose: () => void;
        children: Snippet;
    } = $props();
</script>

<Border
    variant={kind === 'furniture' ? 2 : 1}
    tint={kind === 'furniture' ? '#3d3d3d' : undefined}
    class="font-goldfish w-(--nitro-infostand-width) max-w-full shrink-0 p-[10px] text-[9px] leading-[13px] text-white"
>
    <button
        type="button"
        class="absolute top-[6px] z-10 grid h-4 w-[18px] cursor-pointer place-items-center focus-visible:outline-2 focus-visible:outline-white"
        style:right={kind === 'pet' ? '2px' : '4px'}
        aria-label={i18n.t('generic.close', 'Close')}
        onclick={onclose}
    >
        <img
            class="pixel-art"
            src="/assets/flash/infostand/info_close.png"
            alt=""
            width="15"
            height="15"
        />
    </button>
    <h2
        class={[
            'font-goldfish-bold min-h-3 leading-3 break-words',
            kind === 'player' ? 'mr-[17px] mb-[3px] pl-[18px]' : 'mx-0 mr-[17px]',
            kind === 'furniture' && 'relative top-px mb-[5px] pl-0.5',
            kind === 'bot' && 'mb-[3px]',
            kind === 'pet' && 'ml-[17px] text-center',
        ]}
    >
        <FlashLabel
            text={title}
            textStyle="bold_advanced"
            onloadfont={loadFlashFont}
            color={0xffffff}
            wrap={12}
            center={kind === 'pet'}
        />
    </h2>
    {#if kind === 'player'}
        <img
            class="pixel-art absolute top-[11px] left-2"
            src="/assets/flash/infostand/house_icon.png"
            width="11"
            height="10"
            alt=""
        />
    {/if}
    {@render children()}
</Border>
