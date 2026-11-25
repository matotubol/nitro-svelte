<script lang="ts">
    import { onMount } from 'svelte';
    import { TimerBag } from '../../src/lib/TimerBag';
    import { trading } from '../../src/features/room/trading/trading.state.svelte';
    import type { TradeCommand } from '../../src/features/room/trading/tradingModel';
    import type { TradeStateMessageType } from '@nitrodevco/nitro-packets';
    import type { ITradingItem } from '@nitrodevco/nitro-api';

    import InventoryFeature from '../../src/app/features/InventoryFeature.svelte';
    import TradingNoticeView from '../../src/features/room/trading/TradingNoticeView.svelte';
    import { inventory } from '../../src/features/inventory/inventory.state.svelte';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { config } from '../../src/runtime/config/config.state.svelte';
    import { i18n } from '../../src/runtime/localization/i18n.state.svelte';
    import { windows } from '../../src/runtime/windows/windows.state.svelte';
    import { roomScope } from '../../src/runtime/session/scopes';
    import {
        item,
        stuff,
    } from '../../src/features/inventory/__tests__/inventoryFixtures';
    import {
        FurnitureTypeEnum,
        TradeAction,
        TradeActionResult,
        TradeStage,
    } from '@nitrodevco/nitro-api';

    const own = {
        playerId: 1,
        name: 'You',
        accepted: false,
        confirmed: false,
        items: [],
    };
    const peer = { ...own, playerId: 2, name: 'TestTrader' };
    const samples = Array.from({ length: 12 }, (_, i) =>
        item(i + 1, {
            spriteId: i < 3 ? 1 : i,
            type: FurnitureTypeEnum.Wall,
            isWallItem: true,
            stuffData: stuff({ legacy: '101' }),
        }),
    );
    const bulkOwn = Array.from({ length: 200 }, (_, i) =>
        item(1001 + i, { ...samples[0], itemId: 1001 + i }),
    );
    const bulkPeer = Array.from({ length: 100 }, (_, i) =>
        item(2001 + i, { ...samples[9], itemId: 2001 + i }),
    );
    const inTrade = (id: number): ITradingItem => ({
        ...[...samples, ...bulkOwn, ...bulkPeer].find(value => value.itemId === id)!,
        roomItemId: id,
        creationDay: 0,
        creationMonth: 0,
        creationYear: 0,
    });
    let commands = $state<string[]>([]);
    let detach: (() => void) | undefined;
    const timers = new TimerBag();
    let simulatedTrade: TradeStateMessageType;
    let openingId = '';
    const patch = (change: Partial<TradeStateMessageType>, requestId = '') => {
        simulatedTrade = {
            ...simulatedTrade,
            ...change,
            requestId,
            stateVersion: simulatedTrade.stateVersion + 1,
        };
        trading.apply(simulatedTrade);
    };
    const receive = (command: TradeCommand) => {
        if (command.type === 'open' || command.tradeId !== simulatedTrade.tradeId)
            return;
        const items = simulatedTrade.first.items;
        switch (command.action) {
            case TradeAction.Add:
            case TradeAction.Remove:
                patch(
                    {
                        first: {
                            ...own,
                            items:
                                command.action === TradeAction.Add
                                    ? [...items, ...command.itemIds.map(inTrade)]
                                    : items.filter(
                                          item =>
                                              !command.itemIds.includes(item.itemId),
                                      ),
                        },
                        second: { ...simulatedTrade.second, accepted: false },
                        revision: simulatedTrade.revision + 1,
                    },
                    command.requestId,
                );
                return;
            case TradeAction.Lock:
                patch(
                    {
                        first: { ...simulatedTrade.first, accepted: true },
                        stage: simulatedTrade.second.accepted
                            ? TradeStage.Confirming
                            : TradeStage.Offering,
                    },
                    command.requestId,
                );
                return;
            case TradeAction.Unlock:
                patch(
                    {
                        first: { ...simulatedTrade.first, accepted: false },
                        second: { ...simulatedTrade.second, accepted: false },
                        stage: TradeStage.Offering,
                        revision: simulatedTrade.revision + 1,
                    },
                    command.requestId,
                );
                return;
            case TradeAction.Confirm:
                patch(
                    { first: { ...simulatedTrade.first, confirmed: true } },
                    command.requestId,
                );
                return;
            case TradeAction.Cancel:
                patch({ stage: TradeStage.Closed }, command.requestId);
                return;
            case TradeAction.Status:
                patch({}, command.requestId);
                return;
        }
    };
    const start = (restricted = false, bulk = false) => {
        timers.disposeAll();
        detach?.();
        detach = trading.attachTransport(
            command => {
                if (command.type === 'open') openingId = command.requestId;
                commands = [...commands.slice(-9), JSON.stringify(command)];
                timers.timeout(() => receive(command), 250);
                return true;
            },
            () => ({ roomId: 1, playerId: 1, epoch: 1, server: 'review' }),
        );
        trading.requestOpen(42, 2);
        if (restricted) {
            trading.openFailed(openingId, 'This account cannot trade.');
            return;
        }
        simulatedTrade = {
            tradeId: crypto.randomUUID(),
            roomId: 1,
            revision: 0,
            stateVersion: 1,
            stage: TradeStage.Offering,
            requestId: openingId,
            result: 0,
            first: own,
            second: peer,
        };
        trading.apply(simulatedTrade);
        inventory.loadStrip(bulk ? bulkOwn : samples);
        inventory.select(inventory.strip.groups[0].groupId);
        patch({
            revision: 1,
            first: {
                ...own,
                items: (bulk ? bulkOwn : [samples[0]]).map(i => inTrade(i.itemId)),
            },
            second: {
                ...peer,
                items: (bulk ? bulkPeer : [samples[9]]).map(i => inTrade(i.itemId)),
            },
        });
    };
    const acceptPeer = () =>
        patch({
            second: { ...simulatedTrade.second, accepted: true },
            stage: simulatedTrade.first.accepted
                ? TradeStage.Confirming
                : TradeStage.Offering,
        });
    const confirmPeer = () => {
        if (simulatedTrade.first.confirmed) patch({ stage: TradeStage.Completed });
    };
    const unavailable = () => {
        detach?.();
        detach = undefined;
        trading.requestOpen(42, 2);
    };
    const makeGift = () =>
        patch({
            stage: TradeStage.Offering,
            revision: simulatedTrade.revision + 1,
            first: { ...simulatedTrade.first, accepted: false, confirmed: false },
            second: peer,
        });
    const warnAboutName = () =>
        trading.showNameWarning({
            name: peer.name,
            roomMatches: ['Test.Trader'],
            friendMatches: ['TestTrader.'],
        });
    onMount(() => {
        config.set({
            'asset.urls.catalog.thumbnails':
                '/assets/flash/inventory/trading/review-item.svg',
        });
        furniData.parseWallItems(
            Array.from({ length: 12 }, (_, i) => ({
                id: i + 1,
                classname: 'floor',
                name: `Floor covering ${i + 1}`,
                description: 'A furniture sample for trading.',
                revision: 1,
            })),
        );
        i18n.addFurnitureTexts(Object.values(furniData.wallItems));
        start();
        return () => {
            timers.disposeAll();
            detach?.();
        };
    });
</script>

<div class="min-h-screen bg-[#34464e] p-4 text-white">
    <h1 class="text-xl font-bold">Trading review - simulated server</h1>
    <div class="mt-3 flex flex-wrap gap-3">
        <button onclick={() => start()}>Restart trade</button>
        <button onclick={() => start(false, true)}>200 vs 100 stacked copies</button>
        <button onclick={acceptPeer}>Peer accepts</button>
        <button onclick={confirmPeer}>Peer confirms</button>
        <button onclick={() => start(true)}>Restricted account</button>
        <button onclick={makeGift}>One-sided gift</button>
        <button onclick={warnAboutName}>Similar name</button>
        <button onclick={() => patch({ stage: TradeStage.Settling })}
            >Check settlement</button
        >
        <button
            onclick={() =>
                patch({
                    stage: TradeStage.Closed,
                    result: TradeActionResult.SettlementRefused,
                })}>Refuse settlement</button
        >
        <button onclick={() => patch({ stage: TradeStage.Closed })}>Peer leaves</button>
        <button onclick={() => roomScope.reset()}>Leave room</button>
        <button onclick={unavailable}>Unavailable</button>
    </div>
    <pre class="absolute bottom-4 left-4 text-xs">{commands.join('\n')}</pre>
</div>
{#if windows.isVisible('inventory')}<InventoryFeature />{/if}
<TradingNoticeView />
