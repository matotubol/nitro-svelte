import type {
    FurnitureSpecialType,
    FurnitureTypeEnum,
    IObjectData,
} from '@nitrodevco/nitro-api';
import type { IFurnitureListItem } from '@nitrodevco/nitro-packets';

/*
 * One piece of furniture the player owns, in the shape the strip actually reads. The
 * wire record stops at the handler (CONTRIBUTION.md, "How Svelte and packets fit together"): a
 * protocol field the inventory never looks at cannot leak into a view from here.
 *
 * `stuffData` is the exception that stays: it is an engine value (nitro-api), not a
 * packet shape, and the room mover is handed the very same instance on placement.
 */
export type InventoryItem = {
    readonly itemId: number;
    readonly type: FurnitureTypeEnum;
    readonly spriteId: number;
    readonly category: FurnitureSpecialType;
    readonly stuffData: IObjectData;
    /** the floor item's variant key — what the mover carries as instance data */
    readonly extra: number;
    readonly isWallItem: boolean;
    readonly isGroupable: boolean;
    readonly isTradeable: boolean;
    readonly isRecyclable: boolean;
    /** a rental goes back when its period ends, and cannot be moved once it is standing */
    readonly isRented: boolean;
    readonly hasRentPeriodStarted: boolean;
    readonly secondsToExpiration: number;
    readonly rentExpiresAt?: number;
    /** the room it is currently standing in, or -1 for one sitting in the strip */
    readonly flatId: number;
};

export const toInventoryItem = (wire: IFurnitureListItem): InventoryItem => ({
    itemId: wire.itemId,
    type: wire.itemType,
    spriteId: wire.spriteId,
    category: wire.category,
    stuffData: wire.stuffData,
    extra: wire.extra,
    isWallItem: wire.isWallItem,
    isGroupable: wire.isGroupable,
    isTradeable: wire.isTradeable,
    isRecyclable: wire.isRecyclable,
    isRented: wire.isRented,
    hasRentPeriodStarted: wire.hasRentPeriodStarted,
    secondsToExpiration: wire.secondsToExpiration,
    rentExpiresAt:
        wire.isRented && wire.hasRentPeriodStarted
            ? Date.now() + wire.secondsToExpiration * 1000
            : undefined,
    flatId: wire.flatId,
});
