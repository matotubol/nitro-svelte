<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { tradingLayout } from './layouts/tradingLayout';
    import { trading } from './trading.state.svelte';

    const { oncontinue }: { oncontinue: () => void } = $props();
</script>

<div style:width="{tradingLayout.width}px">
    <Border variant={102} class="h-[68px]">
        <span class="absolute top-1.5 left-[11px] grid size-[30px] place-items-center">
            <img
                class="pixel-art"
                src="/assets/images/layouts/trade_minimized_icon.png"
                alt=""
            />
        </span>
        <p class="text-style-headline-big absolute top-2 left-[42px] text-black">
            {i18n.t(
                'inventory.trading.minimized.trade_in_progress',
                'Trade in progress',
            )}
        </p>
        <Button
            variant={3}
            class="absolute top-9 left-[7px] h-7 w-[70px]"
            onclick={oncontinue}
        >
            {i18n.t('inventory.trading.minimized.continue_trade', 'Continue')}
        </Button>
        <Button
            variant={3}
            class="absolute top-9 right-[10px] h-7 w-14"
            disabled={!trading.canCancel}
            onclick={() => trading.cancel()}
        >
            {i18n.t('generic.cancel', 'Cancel')}
        </Button>
    </Border>
</div>
