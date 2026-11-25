<script lang="ts">
    import { TradeAction } from '@nitrodevco/nitro-api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { trading } from './trading.state.svelte';
    import TradingOffer from './TradingOffer.svelte';
    import { tradingLayout } from './layouts/tradingLayout';

    const gift = $derived(
        !!trading.ownOffer?.items.length && !trading.otherOffer?.items.length,
    );
    const status = $derived.by(() => {
        if (trading.phase === 'confirming' && trading.pending === TradeAction.Confirm)
            return i18n.t(
                'inventory.trading.confirm.sending',
                'Sending your confirmation…',
            );
        switch (trading.phase) {
            case 'opening':
                return i18n.t(
                    'inventory.trading.opening',
                    'Waiting for the trade to open…',
                );
            case 'countdown':
            case 'confirming':
                if (gift)
                    return i18n.t(
                        'inventory.trading.confirm_gift_review',
                        'You are giving furniture to the other player and will receive no items.',
                    );
                return i18n.t(
                    'inventory.trading.info.confirm',
                    'Check both offers carefully, then confirm the trade.',
                );
            case 'waiting':
                return i18n.t(
                    'inventory.trading.info.waiting',
                    'Waiting for the other player to confirm…',
                );
            case 'settling':
                return i18n.t('inventory.trading.checking', 'Checking trade result…');
            case 'cancelling':
                return i18n.t('inventory.trading.cancelling', 'Cancelling the trade…');
            default:
                return i18n.t(
                    'inventory.trading.info.add',
                    'Add furniture from your inventory, then accept the offer.',
                );
        }
    });
    const acceptLabel = $derived(
        trading.phase === 'countdown'
            ? i18n.t('inventory.trading.countdown', 'Confirm (%counter%)', {
                  counter: String(trading.secondsLeft),
              })
            : trading.phase === 'confirming' || trading.phase === 'waiting'
              ? gift
                  ? i18n.t('inventory.trading.confirm_gift', 'Confirm gift')
                  : i18n.t('inventory.trading.confirm', 'Confirm')
              : i18n.t(
                    trading.ownAccepted
                        ? 'inventory.trading.modify'
                        : 'inventory.trading.accept',
                    trading.ownAccepted ? 'Modify' : 'Accept',
                ),
    );

    const { trade_container, button_container, button_accept, button_cancel } =
        tradingLayout.regions;
</script>

<div
    class="flex flex-col gap-[7px] text-[12px] text-black"
    style:width="{tradingLayout.width}px"
>
    <div style:height="{trading.own ? trade_container.height : 64}px">
        <Border variant={102} class="h-full">
            <p
                role="status"
                class="absolute top-[7px] left-2 w-[461px] text-center leading-[16px] opacity-60"
            >
                {status}
            </p>
            {#if trading.own && trading.other && trading.ownOffer && trading.otherOffer}
                <div
                    class="absolute"
                    style:left="{tradingLayout.regions.offers_0.x}px"
                    style:top="{tradingLayout.regions.offers_0.y}px"
                >
                    <TradingOffer
                        participant={trading.own}
                        offer={trading.ownOffer}
                        accepted={trading.ownAccepted}
                        own
                    />
                </div>
                <div
                    class="absolute top-10 left-[239px] h-40 border-l border-black/20"
                ></div>
                <div
                    class="absolute"
                    style:left="{tradingLayout.regions.offers_1.x}px"
                    style:top="{tradingLayout.regions.offers_1.y}px"
                >
                    <TradingOffer
                        participant={trading.other}
                        offer={trading.otherOffer}
                        accepted={trading.otherAccepted}
                    />
                </div>
            {/if}
        </Border>
    </div>
    <div class="relative" style:height="{button_container.height}px">
        {#if trading.own}
            <Button
                variant={3}
                style={regionStyle(button_container, button_accept)}
                disabled={!(trading.canConfirm || trading.canAccept)}
                onclick={() =>
                    trading.phase === 'confirming'
                        ? trading.confirm()
                        : trading.accept()}>{acceptLabel}</Button
            >
        {/if}
        <Button
            variant={3}
            style={regionStyle(button_container, button_cancel)}
            disabled={!trading.canCancel}
            onclick={() => trading.cancel()}
            >{i18n.t('generic.cancel', 'Cancel')}</Button
        >
    </div>
</div>
