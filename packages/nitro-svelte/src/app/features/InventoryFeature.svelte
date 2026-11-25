<script lang="ts">
    import InventoryView from '#base/features/inventory';
    import { TradingMinimizedView, TradingView } from '#base/features/room';
    import { trading } from '#base/features/room/api';
    let tradeHeight = $state(0);
</script>

<InventoryView extensionHeight={trading.active ? tradeHeight + 5 : 0}>
    {#snippet extension(minimized, resume)}
        {#if trading.active}
            <div class="pt-[5px]">
                <div bind:clientHeight={tradeHeight}>
                    {#if minimized}
                        <TradingMinimizedView oncontinue={resume} />
                    {:else}
                        <TradingView />
                    {/if}
                </div>
            </div>
        {/if}
    {/snippet}
</InventoryView>
