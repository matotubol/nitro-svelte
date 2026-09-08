<script lang="ts">
    import InventoryView from '#base/features/inventory';
    import { TradingView, TradingNoticeView } from '#base/features/room';
    import { trading } from '#base/features/room/api';
    let tradeHeight = $state(0);
    const showTrade = $derived(trading.active || trading.phase === 'unavailable');
</script>

<InventoryView extensionHeight={showTrade ? tradeHeight + 5 : 0}>
    {#snippet extension()}
        {#if showTrade}
            <div class="pt-[5px]">
                <div bind:clientHeight={tradeHeight}><TradingView /></div>
            </div>
        {/if}
    {/snippet}
</InventoryView>
<TradingNoticeView />
