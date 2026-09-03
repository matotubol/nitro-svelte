import {
    FurniturePlacementError,
    FurnitureSpecialType,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';

import type { BuildInsert } from '#base/core/room/roomBuild.state.svelte';

import type { InventoryGroup } from './inventoryGroup';
import type { InventoryItem } from './inventoryItem';

/*
 * `requestSelectedFurniPlacement` diverts these three straight to an apply-decoration
 * packet instead of handing them to the room mover — they repaint a plane and are never
 * dragged onto a tile. Neither that composer nor its handler exists on either side of
 * this client yet, so the action stays closed rather than arming a ghost that can never
 * land.
 */
const DECORATION_TYPES: readonly FurnitureSpecialType[] = [
    FurnitureSpecialType.WallPaper,
    FurnitureSpecialType.Floor,
    FurnitureSpecialType.Landscape,
];

export const isDecorationItem = (item: InventoryItem): boolean =>
    DECORATION_TYPES.includes(item.category);

/*
 * `FurniView.setViewToState` only blocks placing when a *rented* item is already
 * standing in a room — an owned copy keeps its flat id and stays placeable.
 */
export const canPlaceItem = (item: InventoryItem): boolean =>
    !(item.isRented && item.flatId > -1);

/*
 * `requestSelectedFurniToMover` hands the mover a legacy string instead of the parsed
 * stuff data for posters and external images, because both render off that string
 * rather than off a state.
 */
export const usesLegacyStringPlacement = (
    item: InventoryItem,
    isExternalImage: boolean,
): boolean => item.category === FurnitureSpecialType.Poster || isExternalImage;

/** What the client knows about the room the item would land in. */
export type PlacementContext = {
    readonly isInRoom: boolean;
    readonly hasRoomRights: boolean;
};

/*
 * The guard ladder from `FurniModel.requestSelectedFurniPlacement`. Nothing here is a
 * security boundary — the server runs the same checks again — it decides what the UI
 * offers, and which reason the disabled button gives. First failing rung wins.
 */
export const placementError = (
    item: InventoryItem | undefined,
    context: PlacementContext,
): FurniturePlacementError => {
    if (!item) return FurniturePlacementError.NoItem;

    if (!context.isInRoom) return FurniturePlacementError.NotInRoom;

    if (!canPlaceItem(item)) return FurniturePlacementError.RentedInRoom;

    if (isDecorationItem(item)) return FurniturePlacementError.UnsupportedType;

    if (!context.hasRoomRights) return FurniturePlacementError.NoPermission;

    return FurniturePlacementError.None;
};

/** The stack a repeated placement is walking down, and what it has handed over so far. */
export type PlacementRun = {
    readonly groupId: number;
    readonly itemIds: readonly number[];
};

/*
 * `GroupItem.peek` off the top of the stack, then `attemptPlaceNextFurni` walking *down*
 * it from the item just handed over — so a stack of ten chairs places ten times without
 * reopening the strip. With no run in progress this is a plain peek.
 *
 * The original tracks a `selectedItemIndex` and decrements it. This tracks the ids
 * already handed over instead, because the stack shrinks underneath the run: the
 * `FurniListRemove` for a placed item can land either side of the local placed event,
 * and an index would then point at the wrong chair — or off the end of the stack.
 */
export const nextPlaceableItem = (
    group: InventoryGroup | undefined,
    run: PlacementRun | undefined,
): InventoryItem | undefined => {
    if (!group) return undefined;

    // a run belongs to the stack it started on; anything else starts fresh
    const placed = new Set(run?.groupId === group.groupId ? run.itemIds : []);

    for (let index = group.items.length - 1; index >= 0; index--) {
        const item = group.items[index];

        if (!placed.has(item.itemId)) return item;
    }

    return undefined;
};

/*
 * What the room mover needs to raise a ghost for this item. The ghost deliberately keeps
 * the real item id, so the object the server adds back lands on the same id and the
 * build policy's `object-added` hook reselects the drop under the cursor.
 */
export const buildInsertFor = (
    item: InventoryItem,
    isExternalImage: boolean,
): BuildInsert => {
    const isLegacyString = usesLegacyStringPlacement(item, isExternalImage);

    return {
        objectId: item.itemId,
        category: item.isWallItem
            ? RoomObjectCategoryEnum.Wall
            : RoomObjectCategoryEnum.Floor,
        typeId: item.spriteId,
        instanceData: isLegacyString
            ? item.stuffData.getLegacyString()
            : item.extra.toString(),
        stuffData: isLegacyString ? undefined : item.stuffData,
        state: isLegacyString ? -1 : item.stuffData.state,
    };
};
