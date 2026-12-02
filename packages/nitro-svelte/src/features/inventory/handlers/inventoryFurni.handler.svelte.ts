import {
    FurniListAddOrUpdateEventMessage,
    FurniListEventMessage,
    FurniListInvalidateEventMessage,
    FurniListRemoveEventMessage,
    FurniListRemoveMultipleEventMessage,
    UnseenItemsEventMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';
import { socket } from '#base/runtime/net/socket.svelte';

import { inventory } from '../inventory.state.svelte';
import { inventoryUnseen } from '../inventoryUnseen.state.svelte';
import type { InventoryItem } from '../inventoryItem';
import { toInventoryItem } from '../inventoryItem';

/*
 * The furniture strip's wire bridge. Registered in app/session/registerSession.svelte.ts, not by
 * the window: items keep arriving while the strip is closed (a catalog purchase, a trade,
 * a pickup), and the repeated placement run runs with the window deliberately hidden.
 *
 * Packet shapes stop here — everything below the handler sees `InventoryItem`.
 */
export const inventoryFurniHandler = (): void => {
    listen(UnseenItemsEventMessage, data => inventoryUnseen.receive(data.categories));
    /*
     * A full list arrives split across fragments and only means anything whole, so the
     * pieces are buffered until every slot is filled. Tagged with the connection epoch
     * (CONTRIBUTION.md, Lifetime and ownership): a reconnect halfway through a stream must not fold the old
     * session's fragments into the new one's list.
     */
    let pending:
        { epoch: number; fragments: (InventoryItem[] | undefined)[] } | undefined =
        undefined;

    listen(FurniListEventMessage, data => {
        const items = data.items.map(toInventoryItem);

        if (data.totalFragments === 1) {
            pending = undefined;

            inventory.loadStrip(items);

            return;
        }

        if (
            !pending ||
            pending.epoch !== socket.epoch ||
            pending.fragments.length !== data.totalFragments
        ) {
            pending = {
                epoch: socket.epoch,
                fragments: new Array<InventoryItem[] | undefined>(
                    data.totalFragments,
                ).fill(undefined),
            };
        }

        pending.fragments[data.currentFragment] = items;

        if (pending.fragments.some(fragment => fragment === undefined)) return;

        const complete = pending.fragments.flatMap(fragment => fragment ?? []);

        pending = undefined;

        inventory.loadStrip(complete);
    });

    listen(FurniListAddOrUpdateEventMessage, data => {
        inventory.pushItems(data.items.map(toInventoryItem));
    });

    listen(FurniListRemoveEventMessage, data => {
        inventory.dropItems([data.itemId]);
    });

    listen(FurniListRemoveMultipleEventMessage, data => {
        inventory.dropItems(data.itemIds);
    });

    listen(FurniListInvalidateEventMessage, () => {
        // stale, not gone: the strip stays on screen and reloads when it is next opened
        inventory.invalidate();
    });
};
