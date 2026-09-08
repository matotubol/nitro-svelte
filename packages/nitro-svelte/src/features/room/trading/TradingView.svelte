<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import StepButton from '#base/ui/controls/StepButton.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import { trading } from './trading.state.svelte';
    import TradingOffer from './TradingOffer.svelte';
    import { tradingLayout } from './layouts/tradingLayout';

    const status = $derived.by(() => {
        switch (trading.phase) {
            case 'unavailable':
                return i18n.t(
                    'inventory.trading.unavailable',
                    'Trading is not available on this hotel yet.',
                );
            case 'opening':
                return i18n.t(
                    'inventory.trading.opening',
                    'Waiting for the trade to open…',
                );
            case 'countdown':
            case 'confirming':
                return i18n.t(
                    'inventory.trading.info.confirm',
                    'Check both offers carefully, then confirm the trade.',
                );
            case 'waiting':
                return i18n.t(
                    'inventory.trading.info.waiting',
                    'Waiting for the other player to confirm…',
                );
            case 'cancelling':
                return i18n.t('inventory.trading.cancelling', 'Cancelling the trade…');
            case 'completed':
                return i18n.t('inventory.trading.completed', 'Trade completed.');
            case 'closed':
                return i18n.t('inventory.trading.info.closed', 'The trade was closed.');
            default:
                return i18n.t(
                    'inventory.trading.info.add',
                    'Add furniture from your inventory, then accept the offer.',
                );
        }
    });
    const acceptLabel = $derived(
        trading.phase === 'countdown'
            ? `${i18n.t('inventory.trading.confirm', 'Confirm')} (${trading.secondsLeft})`
            : trading.phase === 'confirming' || trading.phase === 'waiting'
              ? i18n.t('inventory.trading.confirm', 'Confirm')
              : i18n.t(
                    trading.ownAccepted
                        ? 'inventory.trading.modify'
                        : 'inventory.trading.accept',
                    trading.ownAccepted ? 'Modify' : 'Accept',
                ),
    );
</script>

<div
    class="flex flex-col gap-[7px] text-[12px] text-black"
    style:width="{tradingLayout.width}px"
>
    <Border variant={102} class={trading.own ? 'relative h-[233px]' : 'relative h-16'}>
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
    {#if trading.requiredSilver > 0}
        <Border variant={3} tint="#a0ccd8" class="relative h-[59px] text-center">
            <strong class="absolute top-[5px] left-0 w-full text-[11px]"
                >{i18n.t('inventory.trading.silver_fee', 'Trading fee')}</strong
            >
            <img
                src="/assets/flash/inventory/trading/silver-arrow-right.png"
                alt=""
                width="156"
                height="28"
                class="absolute top-[27px] left-[30px] opacity-45"
            />
            <img
                src="/assets/flash/inventory/trading/silver-arrow-left.png"
                alt=""
                width="156"
                height="28"
                class="absolute top-[27px] left-[292px] opacity-45"
            />
            <div class="absolute top-[30px] left-[11px] flex gap-[6px]">
                <StepButton
                    increase={false}
                    disabled={!trading.canDecreaseSilver}
                    aria-label={i18n.t(
                        'inventory.trading.silver_remove',
                        'Remove silver',
                    )}
                    onclick={() => trading.changeSilver(false)}
                />
                <StepButton
                    increase={true}
                    disabled={!trading.canIncreaseSilver}
                    aria-label={i18n.t('inventory.trading.silver_add', 'Add silver')}
                    onclick={() => trading.changeSilver(true)}
                />
            </div>
            <span
                class="absolute top-[29px] left-[97px] w-10 text-[18px] leading-6 text-white"
                >{trading.ownSilver}</span
            >
            <span
                class="absolute top-[29px] left-[342px] w-10 text-[18px] leading-6 text-white"
                >{trading.otherSilver}</span
            >
            <span
                class="absolute top-[29px] left-1/2 flex -translate-x-1/2 items-center gap-1 text-[14px] whitespace-nowrap"
                class:text-[#ac232a]={trading.ownSilver + trading.otherSilver <
                    trading.requiredSilver}
            >
                {trading.ownSilver + trading.otherSilver}/{trading.requiredSilver}
                <img
                    src="/assets/flash/inventory/trading/silver.png"
                    alt=""
                    width="24"
                    height="24"
                />
            </span>
        </Border>
    {/if}
    {#if (trading.ownOffer?.credits ?? 0) > 0 || (trading.otherOffer?.credits ?? 0) > 0}
        <p class="mx-[5px] bg-[#fc9228] p-[5px]">
            {i18n.t(
                'inventory.trading.warning.credits',
                'Check the credit value of the furniture before confirming.',
            )}
        </p>
    {/if}
    <div class="relative h-[32px]">
        {#if trading.own}
            <Button
                variant={3}
                class="absolute top-0 left-[5px] h-7 w-[157px]"
                disabled={trading.phase !== 'confirming' && !trading.canAccept}
                onclick={() =>
                    trading.phase === 'confirming'
                        ? trading.confirm()
                        : trading.accept()}>{acceptLabel}</Button
            >
        {/if}
        <Button
            variant={3}
            class="absolute top-0 right-[7px] h-7 min-w-[56px]"
            disabled={trading.phase === 'cancelling'}
            onclick={() => trading.cancel()}
            >{i18n.t(
                trading.active ? 'generic.cancel' : 'generic.close',
                trading.active ? 'Cancel' : 'Close',
            )}</Button
        >
    </div>
</div>
