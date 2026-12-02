import {
    FurniturePlacementError,
    MapDataType,
    FurnitureSpecialType,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import type { InventoryGroup } from '../inventoryGroup';
import { EMPTY_STRIP, insertItems } from '../inventoryGroup';
import type { InventoryItem } from '../inventoryItem';
import {
    buildInsertFor,
    nextPlaceableItem,
    placementError,
    usesLegacyStringPlacement,
} from '../inventoryPlacement';
import { item, stuff } from './inventoryFixtures';

const inRoom = { isInRoom: true, hasRoomRights: true };

const stack = (...items: InventoryItem[]): InventoryGroup =>
    insertItems(EMPTY_STRIP, items).groups[0];

describe('the placement guard ladder', () => {
    it('places each catalog gift with the wrapping chosen for that instance', () => {
        for (const extra of [0, 1002, 4009, 8010]) {
            const tag = new MapDataType();
            Object.assign(tag.data, {
                catalogGift: '1',
                message: 'Hi',
                wrapping: String(extra),
            });
            const gift = item(300, {
                category: FurnitureSpecialType.Present,
                isGroupable: false,
                extra,
                stuffData: tag,
            });
            expect(nextPlaceableItem(stack(gift), undefined)).toBe(gift);
            expect(buildInsertFor(gift, false)).toMatchObject({
                objectId: 300,
                instanceData: String(extra),
                stuffData: tag,
            });
        }
    });

    it('passes an owned floor item in a room the player may decorate', () => {
        expect(placementError(item(1), inRoom)).toBe(FurniturePlacementError.None);
    });

    it('answers the first failing rung, in order', () => {
        expect(placementError(undefined, inRoom)).toBe(FurniturePlacementError.NoItem);

        expect(placementError(item(1), { isInRoom: false, hasRoomRights: true })).toBe(
            FurniturePlacementError.NotInRoom,
        );

        // a rental already standing somewhere outranks the rights check
        expect(
            placementError(item(1, { isRented: true, flatId: 7 }), {
                isInRoom: true,
                hasRoomRights: false,
            }),
        ).toBe(FurniturePlacementError.RentedInRoom);

        expect(placementError(item(1, { isRented: true, flatId: -1 }), inRoom)).toBe(
            FurniturePlacementError.None,
        );

        expect(placementError(item(1), { isInRoom: true, hasRoomRights: false })).toBe(
            FurniturePlacementError.NoPermission,
        );
    });

    it('allows room surfaces through the direct apply action', () => {
        for (const category of [
            FurnitureSpecialType.WallPaper,
            FurnitureSpecialType.Floor,
            FurnitureSpecialType.Landscape,
        ]) {
            expect(placementError(item(1, { category }), inRoom)).toBe(
                FurniturePlacementError.None,
            );
        }
    });
});

describe('walking a stack', () => {
    it('peeks the top when no run is in flight', () => {
        expect(
            nextPlaceableItem(stack(item(1), item(2), item(3)), undefined)?.itemId,
        ).toBe(3);
    });

    it('walks down past everything the run already handed over', () => {
        const group = stack(item(1), item(2), item(3));
        const run = { groupId: group.groupId, itemIds: [3, 2] };

        expect(nextPlaceableItem(group, run)?.itemId).toBe(1);
    });

    it('runs dry once the stack is exhausted', () => {
        const group = stack(item(1), item(2));

        expect(
            nextPlaceableItem(group, { groupId: group.groupId, itemIds: [2, 1] }),
        ).toBeUndefined();
    });

    /*
     * The strip shrinks underneath a run: the removal for a placed item can land either
     * side of the local placed event. Tracking ids rather than an index is what makes
     * that harmless.
     */
    it('is unmoved by the placed items disappearing from the stack mid-run', () => {
        const group = stack(item(2), item(1));
        const run = { groupId: group.groupId, itemIds: [3] };

        expect(nextPlaceableItem(group, run)?.itemId).toBe(1);
    });

    it('ignores a run that belongs to another stack', () => {
        const group = stack(item(1), item(2));

        expect(nextPlaceableItem(group, { groupId: -99, itemIds: [2] })?.itemId).toBe(
            2,
        );
        expect(nextPlaceableItem(undefined, undefined)).toBeUndefined();
    });
});

describe('what the mover is handed', () => {
    it('keeps the real item id so the server copy lands on it and gets reselected', () => {
        const insert = buildInsertFor(item(88), false);

        expect(insert.objectId).toBe(88);
        expect(insert.category).toBe(RoomObjectCategoryEnum.Floor);
    });

    it('sends a wall item down the wall category', () => {
        expect(buildInsertFor(item(1, { isWallItem: true }), false).category).toBe(
            RoomObjectCategoryEnum.Wall,
        );
    });

    it('carries the variant number for ordinary furniture', () => {
        const insert = buildInsertFor(
            item(1, { extra: 4, stuffData: stuff({ state: 2 }) }),
            false,
        );

        expect(insert.instanceData).toBe('4');
        expect(insert.stuffData).toBeDefined();
        expect(insert.state).toBe(2);
    });

    it('carries the legacy string for posters and external images instead', () => {
        const poster = item(1, {
            category: FurnitureSpecialType.Poster,
            stuffData: stuff({ legacy: '17', state: 2 }),
        });

        expect(usesLegacyStringPlacement(poster, false)).toBe(true);

        const insert = buildInsertFor(poster, false);

        expect(insert.instanceData).toBe('17');
        // both render off that string, so a state would be a second source of truth
        expect(insert.stuffData).toBeUndefined();
        expect(insert.state).toBe(-1);

        expect(
            buildInsertFor(item(2, { stuffData: stuff({ legacy: 'photo' }) }), true)
                .instanceData,
        ).toBe('photo');
    });
});
