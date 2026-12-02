import {
    FurniturePlacementError,
    UnseenItemCategory,
    FurnitureSpecialType,
    InventoryMainFilterEnum,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApplyRoomDecorationComposer } from '@nitrodevco/nitro-packets';
import { socket } from '#base/runtime/net/socket.svelte';

import { room } from '#base/features/room/room.state.svelte';
import { trading } from '#base/features/room/api';
import type {
    BuildInsert,
    RoomBuildSession,
} from '#base/features/room/roomBuild.state.svelte';
import { roomBuild } from '#base/features/room/roomBuild.state.svelte';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { notifications } from '#base/features/notifications/notifications.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

import { inventoryUnseen } from '../inventoryUnseen.state.svelte';
import { inventory } from '../inventory.state.svelte';
import { item, stuff } from './inventoryFixtures';

it('lets a visitor attempt placement and shows the hotel placement notification on refusal', () => {
    enterOwnedRoom();
    room.setOwner(false);
    inventory.loadStrip([item(1)]);
    notifications.clear();
    i18n.merge({
        'room.error.cant_set_not_owner':
            "You don't have rights to put furniture in here!",
        'generic.alert.title': 'Notice!',
    });
    expect(inventory.canPlace).toBe(false);
    expect(inventory.canAttemptPlacement).toBe(true);
    expect(notifications.dialogs).toHaveLength(0);
    expect(inventory.place()).toBe(FurniturePlacementError.NoPermission);
    expect(notifications.items).toMatchObject([
        { message: "You don't have rights to put furniture in here!" },
    ]);
    expect(notifications.dialogs).toHaveLength(0);
    expect(inventory.placementRun).toBeUndefined();
    expect(inventory.strip.groups[0].items).toHaveLength(1);
    notifications.dismiss(notifications.items[0].id);
    expect(notifications.items).toHaveLength(0);
});

/*
 * A build session that accepts every insert and records it. The real one needs a
 * RoomStage; the strip only ever asks it one question — did the mover take this? — so
 * standing one up here keeps the placement run testable without a renderer.
 */
class RecordingBuildSession implements RoomBuildSession {
    readonly inserts: BuildInsert[] = [];
    accepts = true;
    cancelled = 0;

    canManipulate(): boolean {
        return true;
    }

    canPlace(): boolean {
        return true;
    }

    beginMove(): boolean {
        return true;
    }

    beginInsert(insert: BuildInsert): boolean {
        if (!this.accepts) return false;

        this.inserts.push(insert);

        return true;
    }

    dragTo(): void {}
    previewPlace(): void {}
    commitMove(): void {}
    commitPlace(): void {}
    placeOnUser(): void {}
    rotate(): void {}
    requestPickup(): void {}

    cancel(): void {
        this.cancelled++;
    }
}

let attached: RecordingBuildSession | undefined;

/** Puts the player in a room they own, with a mover that will take an insert. */
const enterOwnedRoom = (): RecordingBuildSession => {
    const session = new RecordingBuildSession();

    room.phase = 'ready';
    room.setOwner(true);
    roomBuild.attach(session);

    attached = session;

    return session;
};

/** The last item id the mover was handed, which is what advances a run. */
const lastPlaced = (session: RecordingBuildSession): number =>
    session.inserts[session.inserts.length - 1].objectId;

afterEach(() => {
    vi.restoreAllMocks();
    // the real session is released by the room policy's disposer; this stands in for it
    if (attached) roomBuild.detach(attached);

    attached = undefined;

    connectionScope.reset();
    windows.hide('inventory');
});

describe('loading the strip', () => {
    it('drops pushes until the full list has landed', () => {
        inventory.pushItems([item(1)]);

        expect(inventory.strip.groups).toHaveLength(0);
        expect(inventory.isLoaded).toBe(false);

        inventory.loadStrip([item(1)]);
        inventory.pushItems([item(2, { spriteId: 11 })]);

        expect(inventory.strip.groups).toHaveLength(2);
    });

    it('selects the head of the strip once it arrives', () => {
        inventory.loadStrip([item(1), item(2, { spriteId: 11 })]);

        expect(inventory.selectedGroupId).toBe(inventory.strip.groups[0].groupId);
        expect(inventory.selectedGroup?.spriteId).toBe(10);
    });

    it('keeps a still-present selection across a reload', () => {
        inventory.loadStrip([item(1), item(2, { spriteId: 11 })]);
        inventory.select(inventory.strip.groups[1].groupId);

        const selected = inventory.selectedGroupId;

        inventory.loadStrip([item(1), item(2, { spriteId: 11 })]);

        expect(inventory.selectedGroupId).toBe(selected);
    });

    it('falls back to the head when the selected stack is emptied', () => {
        inventory.loadStrip([item(1), item(2, { spriteId: 11 })]);
        inventory.select(inventory.strip.groups[1].groupId);

        inventory.dropItems([2]);

        expect(inventory.strip.groups).toHaveLength(1);
        expect(inventory.selectedGroupId).toBe(inventory.strip.groups[0].groupId);
    });

    it('re-arms the request when the server invalidates the strip', () => {
        inventory.requestFurniture();
        inventory.loadStrip([item(1)]);

        expect(inventory.isLoaded).toBe(true);

        inventory.invalidate();

        // stale, not gone: the grid keeps what it has until the reload answers
        expect(inventory.isLoaded).toBe(false);
        expect(inventory.strip.groups).toHaveLength(1);
    });

    it('counts actual new copies, highlights their stack first and acknowledges only those ids', () => {
        const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
        const fresh = [{ category: UnseenItemCategory.OwnedFurni, itemIds: [2, 3] }];
        inventoryUnseen.receive(fresh);
        inventory.leaveTab();
        expect(inventoryUnseen.total).toBe(2);
        inventory.loadStrip([
            item(1),
            item(2, { spriteId: 11 }),
            item(3, { spriteId: 11 }),
        ]);
        inventoryUnseen.receive(fresh);
        expect(inventoryUnseen.total).toBe(2);
        expect(
            inventory.pageGroups.map(group => [
                group.spriteId,
                inventory.isUnseenGroup(group),
            ]),
        ).toEqual([
            [11, true],
            [10, false],
        ]);
        inventory.leaveTab();
        expect(send.mock.calls.at(-1)?.[0].compose()).toEqual([1, 2, 2, 3]);
        inventoryUnseen.receive(fresh);
        expect(inventoryUnseen.total).toBe(0);
        inventoryUnseen.receive([
            { category: UnseenItemCategory.OwnedFurni, itemIds: [4] },
        ]);
        expect(inventoryUnseen.total).toBe(1);
        inventory.dropItems([4]);
        expect(inventoryUnseen.total).toBe(0);
    });

    it('clears the unseen markers when the strip is put away', () => {
        inventory.loadStrip([item(1)]);
        inventory.pushItems([item(2, { spriteId: 11 })]);

        expect(inventory.strip.groups[0].hasUnseenItems).toBe(true);

        inventory.markSeen();

        expect(inventory.strip.groups.some(group => group.hasUnseenItems)).toBe(false);
    });
});

describe('filtering', () => {
    it('narrows the grid without touching the strip', () => {
        inventory.loadStrip([item(1), item(2, { isWallItem: true, spriteId: 11 })]);

        inventory.setMainFilter(InventoryMainFilterEnum.WallItems);

        expect(inventory.visibleGroups).toHaveLength(1);
        expect(inventory.visibleGroups[0].isWallItem).toBe(true);
        expect(inventory.strip.groups).toHaveLength(2);
    });

    it('matches the search against the localized name', () => {
        inventory.loadStrip([item(1)]);

        // no texts are loaded in a test, so t() falls back to the key itself
        inventory.setSearchText('roomitem.name.10');

        expect(inventory.visibleGroups).toHaveLength(1);

        inventory.setSearchText('nothing like it');

        expect(inventory.visibleGroups).toHaveLength(0);
    });
});

describe('placing', () => {
    it('places matching unplaced floor copies and keeps the ordinary placement run', () => {
        const session = enterOwnedRoom();
        const target = {
            typeId: 10,
            category: RoomObjectCategoryEnum.Floor,
            objectId: 77,
        };
        inventory.loadStrip([
            item(1),
            item(2),
            item(3, { isWallItem: true }),
            item(4, { spriteId: 11 }),
            item(5, { flatId: 123 }),
        ]);
        expect(inventory.canPlaceCopy(target)).toBe(true);
        expect(inventory.placeCopy(target)).toBe(true);
        inventory.continuePlacementRun(lastPlaced(session), true);
        expect(session.inserts.map(insert => insert.objectId)).toEqual([2, 1]);
        inventory.continuePlacementRun(lastPlaced(session), true);
        expect(inventory.placementRun).toBeUndefined();
    });

    it('places only the selected poster variant and ignores stale inventory', () => {
        const session = enterOwnedRoom();
        const poster = { isWallItem: true, category: FurnitureSpecialType.Poster };
        const target = {
            typeId: 10,
            category: RoomObjectCategoryEnum.Wall,
            objectId: 77,
            objectData: stuff({ legacy: '12' }),
        };
        inventory.loadStrip([
            item(1, { ...poster, stuffData: stuff({ legacy: '11' }) }),
            item(2, { ...poster, stuffData: stuff({ legacy: '12' }) }),
        ]);
        inventory.invalidate();
        expect(inventory.placeCopy(target)).toBe(false);
        inventory.loadStrip([
            item(1, { ...poster, stuffData: stuff({ legacy: '11' }) }),
            item(2, { ...poster, stuffData: stuff({ legacy: '12' }) }),
        ]);
        expect(inventory.placeCopy(target)).toBe(true);
        inventory.continuePlacementRun(lastPlaced(session), true);
        expect(session.inserts.map(insert => insert.objectId)).toEqual([2]);
    });

    it('refuses outside a room and says why', () => {
        inventory.loadStrip([item(1)]);

        expect(inventory.canPlace).toBe(false);
        expect(inventory.place()).toBe(FurniturePlacementError.NotInRoom);
    });

    it('hands the mover the top of the stack and gets the window out of the way', () => {
        const session = enterOwnedRoom();

        inventory.loadStrip([item(1), item(2)]);
        windows.show('inventory');

        expect(inventory.canPlace).toBe(true);
        expect(inventory.place()).toBe(FurniturePlacementError.None);

        expect(lastPlaced(session)).toBe(2);
        expect(windows.isVisible('inventory')).toBe(false);
    });

    it('places only the granted instance even when it joins an existing stack', () => {
        const session = enterOwnedRoom();
        inventory.loadStrip([item(101), item(102), item(103)]);
        expect(inventory.placeOwnedItem(104)).toBe(false);
        expect(inventory.placeOwnedItem(102)).toBe(true);
        inventory.continuePlacementRun(102, true);
        expect(session.inserts.map(insert => insert.objectId)).toEqual([102]);
    });

    it('walks down the stack, one drop arming the next', () => {
        const session = enterOwnedRoom();

        inventory.loadStrip([item(1), item(2), item(3)]);
        inventory.place();

        inventory.continuePlacementRun(lastPlaced(session), true);
        inventory.continuePlacementRun(lastPlaced(session), true);

        expect(session.inserts.map(insert => insert.objectId)).toEqual([3, 2, 1]);
        // the stack is not empty yet — the removals have not landed — but the run has
        // handed over every copy, so it ends and the strip comes back
        inventory.continuePlacementRun(lastPlaced(session), true);

        expect(inventory.placementRun).toBeUndefined();
        expect(windows.isVisible('inventory')).toBe(true);
    });

    it('ends the run and shows the strip when a drop misses the room', () => {
        const session = enterOwnedRoom();

        inventory.loadStrip([item(1), item(2)]);
        inventory.place();

        inventory.continuePlacementRun(lastPlaced(session), false);

        expect(session.inserts).toHaveLength(1);
        expect(session.cancelled).toBe(1);
        expect(windows.isVisible('inventory')).toBe(true);
    });

    it('ignores a placed event that is not the copy this run handed over', () => {
        const session = enterOwnedRoom();

        inventory.loadStrip([item(1), item(2)]);
        inventory.place();

        // someone else's furniture landing in the room must not advance our run
        inventory.continuePlacementRun(999, true);

        expect(session.inserts).toHaveLength(1);
        expect(inventory.placementRun).toBeDefined();
    });

    it('ends the run, ghost included, when the player picks a different stack', () => {
        const session = enterOwnedRoom();

        inventory.loadStrip([item(1), item(2, { spriteId: 11 })]);
        inventory.place();

        expect(inventory.placementRun).toBeDefined();

        inventory.select(inventory.strip.groups[1].groupId);

        expect(inventory.placementRun).toBeUndefined();
        expect(session.cancelled).toBe(1);
    });

    /*
     * Not the run's own drop — that finds the stack empty and ends itself first. This is
     * the stack going away underneath a live run: a trade, or a pickup from elsewhere.
     */
    it('ends the run when the stack it was walking disappears entirely', () => {
        const session = enterOwnedRoom();

        inventory.loadStrip([item(1), item(2, { spriteId: 11 })]);
        inventory.place();

        expect(windows.isVisible('inventory')).toBe(false);

        inventory.dropItems([1]);

        expect(inventory.placementRun).toBeUndefined();
        expect(session.cancelled).toBe(1);
        // the window must come back: nothing else would ever reopen it
        expect(windows.isVisible('inventory')).toBe(true);
    });

    it('applies decoration by item id without a ghost or repeated placement run', () => {
        const session = enterOwnedRoom();
        const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
        windows.show('inventory');

        inventory.loadStrip([item(1, { category: FurnitureSpecialType.WallPaper })]);

        expect(inventory.placementError).toBe(FurniturePlacementError.None);
        expect(inventory.place()).toBe(FurniturePlacementError.None);
        expect(send).toHaveBeenCalledWith(expect.any(ApplyRoomDecorationComposer));
        expect(
            (send.mock.calls[0][0] as ApplyRoomDecorationComposer).compose(),
        ).toEqual([1]);
        expect(session.inserts).toEqual([]);
        expect(windows.isVisible('inventory')).toBe(true);
        expect(inventory.strip.groups[0].items).toHaveLength(1);
        expect(inventory.placementRun).toBeUndefined();
    });

    it('requires room ownership to consume a decoration even with furniture rights', () => {
        enterOwnedRoom();
        room.setOwner(false);
        inventory.loadStrip([item(1, { category: FurnitureSpecialType.WallPaper })]);
        expect(inventory.place()).toBe(FurniturePlacementError.NoPermission);
    });
});

describe('trading from inventory', () => {
    it('offers only available copies and blocks placement until the trade ends', () => {
        enterOwnedRoom();
        inventory.loadStrip([
            item(1),
            item(2),
            item(3, { isTradeable: false }),
            item(4, { isRented: true }),
            item(5, { flatId: 10 }),
        ]);
        const send = vi.fn(() => true);
        const detach = trading.attachTransport(send, () => ({
            playerId: 1,
            roomId: 10,
            epoch: 1,
            server: 'test',
        }));
        try {
            const tradeId = crypto.randomUUID();
            const first = {
                playerId: 1,
                name: 'Me',
                accepted: false,
                confirmed: false,
                items: [],
            };
            const start = {
                tradeId,
                roomId: 10,
                revision: 0,
                stateVersion: 1,
                requestId: '',
                result: 0,
                stage: 1,
                first,
                second: { ...first, playerId: 2, name: 'Peer' },
            };
            trading.apply(start);
            trading.apply({
                ...start,
                revision: 1,
                stateVersion: 2,
                first: {
                    ...first,
                    items: [
                        {
                            ...item(1),
                            roomItemId: 1,
                            creationDay: 0,
                            creationMonth: 0,
                            creationYear: 0,
                        },
                    ],
                },
            });
            expect(inventory.tradeableSelection.map(item => item.itemId)).toEqual([2]);
            expect(inventory.offerSelected(2)).toBe(false);
            expect(inventory.offerSelected(1.5)).toBe(false);
            expect(inventory.offerSelected()).toBe(true);
            expect(send).toHaveBeenLastCalledWith(
                expect.objectContaining({
                    type: 'action',
                    action: 0,
                    tradeId,
                    reviewRevision: 1,
                    itemIds: [2],
                }),
            );
            expect(inventory.strip.groups.flatMap(group => group.items)).toHaveLength(
                5,
            );
            expect(inventory.canPlace).toBe(false);
            expect(inventory.place()).toBe(FurniturePlacementError.NoPermission);
        } finally {
            detach();
        }
    });
});

describe('lifetimes', () => {
    it("empties on a reconnect: the strip is one server session's answer", () => {
        inventory.loadStrip([item(1)]);
        inventory.setMainFilter(InventoryMainFilterEnum.WallItems);

        connectionScope.reset();

        expect(inventory.strip.groups).toHaveLength(0);
        expect(inventory.isLoaded).toBe(false);
        expect(inventory.selectedGroupId).toBe(-1);
        expect(inventory.mainFilter).toBe(InventoryMainFilterEnum.All);
    });
});
