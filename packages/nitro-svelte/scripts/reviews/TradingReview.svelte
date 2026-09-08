<script lang="ts">
    import { onMount } from 'svelte';
    import { wallet } from '../../src/features/user/api';
    import { TimerBag } from '../../src/lib/TimerBag';
    import { trading } from '../../src/features/room/trading/trading.state.svelte';
    import type {
        TradeCommand,
        TradeFurniture,
    } from '../../src/features/room/trading/tradingModel';

    import InventoryFeature from '../../src/app/features/InventoryFeature.svelte';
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
    import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

    const own = { userId: 1, name: 'You', canTrade: true };
    const peer = { userId: 2, name: 'TestTrader', canTrade: true };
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
    const inTrade = (id: number): TradeFurniture => ({
        ...[...samples, ...bulkOwn, ...bulkPeer].find(item => item.itemId === id)!,
    });
    let commands = $state<string[]>([]);
    let detach: (() => void) | undefined;
    let fee = $state(false);
    const timers = new TimerBag();
    const receive = (command: TradeCommand, token: number) => {
        if (token !== trading.visitToken) return;
        switch (command.type) {
            case 'open':
                trading.applyOpen(token, own, peer);
                break;
            case 'add':
                if (trading.ownOffer && trading.otherOffer)
                    trading.applyOffers(
                        token,
                        {
                            ...trading.ownOffer,
                            itemCount:
                                trading.ownOffer.itemCount + command.itemIds.length,
                            items: [
                                ...trading.ownOffer.items,
                                ...command.itemIds.map(inTrade),
                            ],
                        },
                        trading.otherOffer,
                    );
                break;
            case 'remove':
                if (trading.ownOffer && trading.otherOffer)
                    trading.applyOffers(
                        token,
                        {
                            ...trading.ownOffer,
                            itemCount: trading.ownOffer.itemCount - 1,
                            items: trading.ownOffer.items.filter(
                                item => item.itemId !== command.itemId,
                            ),
                        },
                        trading.otherOffer,
                    );
                break;
            case 'accept':
                trading.applyAccepted(token, 1, true);
                if (trading.otherAccepted) trading.applyConfirmation(token);
                break;
            case 'unaccept':
                trading.applyAccepted(token, 1, false);
                break;
            case 'confirm':
                trading.applyCompleted(token);
                break;
            case 'decline':
            case 'cancel':
                trading.applyClosed(token, 'Trade cancelled.');
                break;
            case 'silver':
                trading.applySilver(
                    token,
                    10,
                    Math.max(0, trading.ownSilver + (command.increase ? 1 : -1)),
                    trading.otherSilver,
                );
                break;
        }
    };
    const connect = () => {
        detach?.();
        detach = trading.attachTransport(command => {
            commands = [...commands.slice(-9), JSON.stringify(command)];
            const token = trading.visitToken;
            timers.timeout(() => receive(command, token), 250);
            return true;
        });
    };
    const start = (restricted = false, bulk = false) => {
        timers.disposeAll();
        connect();
        trading.reset();
        trading.applyOpen(trading.visitToken, own, { ...peer, canTrade: !restricted });
        inventory.loadStrip(bulk ? bulkOwn : samples);
        inventory.select(inventory.strip.groups[0].groupId);

        trading.applyOffers(
            trading.visitToken,
            {
                userId: 1,
                items: bulk ? bulkOwn : [inTrade(1), inTrade(2)],
                itemCount: bulk ? 200 : 2,
                credits: 0,
            },
            {
                userId: 2,
                items: bulk ? bulkPeer : [inTrade(10)],
                itemCount: bulk ? 100 : 1,
                credits: 5,
            },
        );
        if (fee) trading.applySilver(trading.visitToken, 10, 5, 5);
    };
    const acceptPeer = () => {
        trading.applyAccepted(trading.visitToken, 2, true);
        if (trading.ownAccepted) trading.applyConfirmation(trading.visitToken);
    };
    const unavailable = () => {
        detach?.();
        detach = undefined;
        trading.requestOpen(42);
    };
    onMount(() => {
        wallet.setSilver(100);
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
        <button onclick={() => start(true)}>Restricted account</button>
        <button
            onclick={() =>
                trading.applyClosed(
                    trading.visitToken,
                    'The other player left the room.',
                )}>Peer leaves</button
        >
        <button onclick={() => roomScope.reset()}>Leave room</button>
        <button onclick={unavailable}>Unavailable</button>
        <label
            ><input type="checkbox" bind:checked={fee} onchange={() => start()} /> Silver
            fee</label
        >
    </div>
    <pre class="absolute bottom-4 left-4 text-xs">{commands.join('\n')}</pre>
</div>
{#if windows.isVisible('inventory')}<InventoryFeature />{/if}
