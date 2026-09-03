import type { IFurnitureData } from '@nitrodevco/nitro-api';
import {
    FurnitureSpecialType,
    FurnitureTypeEnum,
    InventoryMainFilterEnum,
    InventoryTypeFilterEnum,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import type { InventoryGroup } from '../inventoryGroup';
import { EMPTY_STRIP, insertItems } from '../inventoryGroup';
import type { InventoryItem } from '../inventoryItem';
import {
    inventoryTypeFilters,
    passesInventoryFilter,
    preserveTypeFilter,
} from '../inventoryFilter';
import { item, stuff } from './inventoryFixtures';

const group = (overrides: Partial<InventoryItem> = {}): InventoryGroup =>
    insertItems(EMPTY_STRIP, [item(1, overrides)]).groups[0];

const furniture = (overrides: Partial<IFurnitureData> = {}): IFurnitureData => ({
    type: FurnitureTypeEnum.Floor,
    id: 10,
    fullName: 'chair',
    className: 'chair',
    category: '',
    localizedName: 'Chair',
    description: '',
    revision: 0,
    tileSizeX: 1,
    tileSizeY: 1,
    tileSizeZ: 0,
    colors: [],
    hasIndexedColor: false,
    colorIndex: 0,
    adUrl: '',
    purchaseOfferId: -1,
    purchaseCouldBeUsedForBuyout: false,
    rentOfferId: -1,
    rentCouldBeUsedForBuyout: false,
    availableForBuildersClub: false,
    customParams: '',
    specialType: FurnitureSpecialType.Default,
    canStandOn: false,
    canSitOn: false,
    canLayOn: false,
    excludeDynamic: false,
    furniLine: '',
    environment: '',
    rare: false,
    isExternalImage: false,
    ...overrides,
});

const passes = (
    target: InventoryGroup,
    data: IFurnitureData | undefined,
    main: InventoryMainFilterEnum,
    type: InventoryTypeFilterEnum = InventoryTypeFilterEnum.Any,
): boolean => passesInventoryFilter(target, data, main, type);

describe('the type list follows the placement filter', () => {
    it('offers wall types for wall items and layout types for room layout', () => {
        expect(inventoryTypeFilters(InventoryMainFilterEnum.WallItems)).toContain(
            InventoryTypeFilterEnum.Dimmers,
        );
        expect(inventoryTypeFilters(InventoryMainFilterEnum.RoomLayout)).toContain(
            InventoryTypeFilterEnum.Wallpapers,
        );
        expect(inventoryTypeFilters(InventoryMainFilterEnum.All)).toContain(
            InventoryTypeFilterEnum.Sittable,
        );
    });

    it('keeps a type the new list still offers and falls back to any otherwise', () => {
        expect(
            preserveTypeFilter(
                InventoryMainFilterEnum.WallItems,
                InventoryTypeFilterEnum.Tradable,
            ),
        ).toBe(InventoryTypeFilterEnum.Tradable);

        expect(
            preserveTypeFilter(
                InventoryMainFilterEnum.WallItems,
                InventoryTypeFilterEnum.Sittable,
            ),
        ).toBe(InventoryTypeFilterEnum.Any);
    });
});

describe('placement filter', () => {
    it('splits floor, wall and the three room surfaces', () => {
        const floor = group();
        const wall = group({ isWallItem: true });
        const wallpaper = group({
            isWallItem: true,
            category: FurnitureSpecialType.WallPaper,
        });

        expect(passes(floor, undefined, InventoryMainFilterEnum.FloorItems)).toBe(true);
        expect(passes(floor, undefined, InventoryMainFilterEnum.WallItems)).toBe(false);

        expect(passes(wall, undefined, InventoryMainFilterEnum.WallItems)).toBe(true);

        // a wallpaper IS a wall item on the wire, but it belongs under room layout
        expect(passes(wallpaper, undefined, InventoryMainFilterEnum.WallItems)).toBe(
            false,
        );
        expect(passes(wallpaper, undefined, InventoryMainFilterEnum.RoomLayout)).toBe(
            true,
        );
    });

    it('lets everything through on All', () => {
        expect(passes(group(), undefined, InventoryMainFilterEnum.All)).toBe(true);
    });
});

describe('type filter', () => {
    const all = InventoryMainFilterEnum.All;

    it('reads sittable off the furni data, and answers false while it is missing', () => {
        const chair = group();

        expect(
            passes(
                chair,
                furniture({ canSitOn: true }),
                all,
                InventoryTypeFilterEnum.Sittable,
            ),
        ).toBe(true);
        expect(passes(chair, furniture(), all, InventoryTypeFilterEnum.Sittable)).toBe(
            false,
        );
        // furnidata streams in after the UI: an unresolved sprite must not throw
        expect(passes(chair, undefined, all, InventoryTypeFilterEnum.Sittable)).toBe(
            false,
        );
    });

    it('reads tradable and recyclable off the item, not the furni data', () => {
        const bound = group({ isTradeable: false, isRecyclable: false });

        expect(passes(bound, undefined, all, InventoryTypeFilterEnum.Tradable)).toBe(
            false,
        );
        expect(passes(bound, undefined, all, InventoryTypeFilterEnum.NonTradable)).toBe(
            true,
        );
        expect(passes(bound, undefined, all, InventoryTypeFilterEnum.Recyclable)).toBe(
            false,
        );
    });

    it('calls a serial-numbered item LTD', () => {
        const ltd = group({ stuffData: stuff({ unique: 42 }) });

        expect(passes(ltd, undefined, all, InventoryTypeFilterEnum.Ltd)).toBe(true);
        expect(passes(group(), undefined, all, InventoryTypeFilterEnum.Ltd)).toBe(
            false,
        );
    });

    it('recognises wired by class name or category', () => {
        const wired = group();

        expect(
            passes(
                wired,
                furniture({ className: 'wf_act_moveuser' }),
                all,
                InventoryTypeFilterEnum.Wired,
            ),
        ).toBe(true);
        expect(
            passes(
                wired,
                furniture({ category: 'wired_trigger' }),
                all,
                InventoryTypeFilterEnum.Wired,
            ),
        ).toBe(true);
        expect(passes(wired, furniture(), all, InventoryTypeFilterEnum.Wired)).toBe(
            false,
        );
    });

    it('reads the special type straight off the group where the wire carries one', () => {
        const sticky = group({ category: FurnitureSpecialType.PostIt });

        expect(passes(sticky, undefined, all, InventoryTypeFilterEnum.Stickies)).toBe(
            true,
        );
        expect(passes(group(), undefined, all, InventoryTypeFilterEnum.Stickies)).toBe(
            false,
        );
    });

    it('treats a multi-tile walkable as a rug, and the magic tiles as not', () => {
        const rug = group();
        const shape = { canStandOn: true, tileSizeX: 2, tileSizeY: 2 };

        expect(
            passes(rug, furniture(shape), all, InventoryTypeFilterEnum.TilesOrRugs),
        ).toBe(true);
        expect(
            passes(
                rug,
                furniture({ ...shape, className: 'tile_walkmagic' }),
                all,
                InventoryTypeFilterEnum.TilesOrRugs,
            ),
        ).toBe(false);
    });
});
