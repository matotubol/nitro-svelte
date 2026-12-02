import type { IObjectData } from '@nitrodevco/nitro-api';
import {
    FurnitureSpecialType,
    FurnitureTypeEnum,
    ObjectDataFlagsEnum,
} from '@nitrodevco/nitro-api';

import type { InventoryItem } from '../inventoryItem';

/*
 * Shared item builders for the inventory suites. `IObjectData` is an interface, so the
 * strip's grouping rules can be exercised against a plain object — only `rarityLevel`,
 * `getLegacyString` and `compare` are ever consulted, and each suite says which it
 * cares about by what it passes in.
 */
export type StuffOptions = {
    legacy?: string;
    rarity?: number;
    unique?: number;
    state?: number;
    /** what `compare` answers — guild furni stacks on it */
    matches?: boolean;
};

export const stuff = (options: StuffOptions = {}): IObjectData => ({
    state: options.state ?? 0,
    isUnique: (options.unique ?? 0) > 0,
    uniqueNumber: options.unique ?? 0,
    uniqueSeries: 0,
    rarityLevel: options.rarity ?? -1,
    flags: ObjectDataFlagsEnum.Legacy,
    parseWrapper: () => undefined,
    initializeFromRoomObjectModel: () => undefined,
    writeRoomObjectModel: () => undefined,
    getLegacyString: () => options.legacy ?? '',
    compare: () => options.matches ?? false,
});

export const item = (
    itemId: number,
    overrides: Partial<InventoryItem> = {},
): InventoryItem => ({
    itemId,
    type: FurnitureTypeEnum.Floor,
    spriteId: 10,
    category: FurnitureSpecialType.Default,
    stuffData: stuff(),
    extra: 0,
    isWallItem: false,
    isGroupable: true,
    isTradeable: true,
    isRecyclable: true,
    isRented: false,
    hasRentPeriodStarted: false,
    secondsToExpiration: -1,
    flatId: -1,
    ...overrides,
});
