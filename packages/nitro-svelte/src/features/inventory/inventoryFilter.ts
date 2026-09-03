import type { IFurnitureData } from '@nitrodevco/nitro-api';
import {
    FurnitureSpecialType,
    InventoryMainFilterEnum,
    InventoryTypeFilterEnum,
} from '@nitrodevco/nitro-api';

import { topItem } from './inventoryGroup';
import type { InventoryGroup } from './inventoryGroup';

/*
 * The two dropdowns over the strip, traced from `FurniView.MAIN_FILTER_IDS` and
 * `FurniGridView.passFilter`. Free-text search is deliberately NOT here: it matches on
 * the localized name and description, which is the labels module's job — this file
 * decides only what the placement and type dropdowns mean.
 */
export const INVENTORY_MAIN_FILTERS: readonly InventoryMainFilterEnum[] = [
    InventoryMainFilterEnum.All,
    InventoryMainFilterEnum.FloorItems,
    InventoryMainFilterEnum.WallItems,
    InventoryMainFilterEnum.RoomLayout,
];

/*
 * The original list carries a `collectibles` entry gated on `GroupItem.isNft()`. There
 * is no NFT model in this client, so the option is left out rather than shipped as a
 * filter that always empties the grid.
 */
const FLOOR_TYPE_FILTERS: readonly InventoryTypeFilterEnum[] = [
    InventoryTypeFilterEnum.Any,
    InventoryTypeFilterEnum.Sittable,
    InventoryTypeFilterEnum.Layable,
    InventoryTypeFilterEnum.TilesOrRugs,
    InventoryTypeFilterEnum.Ltd,
    InventoryTypeFilterEnum.Wired,
    InventoryTypeFilterEnum.CreditFurni,
    InventoryTypeFilterEnum.Clothes,
    InventoryTypeFilterEnum.PetFood,
    InventoryTypeFilterEnum.Tradable,
    InventoryTypeFilterEnum.NonTradable,
    InventoryTypeFilterEnum.Recyclable,
];

const WALL_TYPE_FILTERS: readonly InventoryTypeFilterEnum[] = [
    InventoryTypeFilterEnum.Any,
    InventoryTypeFilterEnum.Windows,
    InventoryTypeFilterEnum.Dimmers,
    InventoryTypeFilterEnum.Stickies,
    InventoryTypeFilterEnum.Paintings,
    InventoryTypeFilterEnum.Tradable,
    InventoryTypeFilterEnum.NonTradable,
    InventoryTypeFilterEnum.Recyclable,
];

const ROOM_LAYOUT_TYPE_FILTERS: readonly InventoryTypeFilterEnum[] = [
    InventoryTypeFilterEnum.Any,
    InventoryTypeFilterEnum.Floors,
    InventoryTypeFilterEnum.Wallpapers,
    InventoryTypeFilterEnum.Landscape,
];

/** `FurniView.getTypeFilterIds`: the type list depends on the placement filter. */
export const inventoryTypeFilters = (
    main: InventoryMainFilterEnum,
): readonly InventoryTypeFilterEnum[] => {
    switch (main) {
        case InventoryMainFilterEnum.WallItems:
            return WALL_TYPE_FILTERS;
        case InventoryMainFilterEnum.RoomLayout:
            return ROOM_LAYOUT_TYPE_FILTERS;
        default:
            return FLOOR_TYPE_FILTERS;
    }
};

/*
 * `FurniView.getPreservedTypeFilter`: switching placement keeps the current type when
 * the new list still offers it, and falls back to `any` when it does not.
 */
export const preserveTypeFilter = (
    main: InventoryMainFilterEnum,
    type: InventoryTypeFilterEnum,
): InventoryTypeFilterEnum =>
    inventoryTypeFilters(main).includes(type) ? type : InventoryTypeFilterEnum.Any;

/** Wallpaper, floor and landscape repaint a plane; they are not "wall items". */
const isRoomLayout = (group: InventoryGroup): boolean =>
    group.category === FurnitureSpecialType.WallPaper ||
    group.category === FurnitureSpecialType.Floor ||
    group.category === FurnitureSpecialType.Landscape;

const isTilesOrRugs = (data: IFurnitureData): boolean => {
    if (data.className.startsWith('tile_walkmagic') || data.className === 'hole')
        return false;

    if (data.category === 'rug' || data.category === 'floor') return true;

    if (data.className.startsWith('carpet')) return true;

    /*
     * The original also demands `canPutStuffOn` and a height under 0.2. Furni data here
     * carries neither, so the remaining shape checks stand in: something walkable that
     * covers more than one tile in both directions is a rug in practice.
     */
    return data.canStandOn && data.tileSizeX > 1 && data.tileSizeY > 1;
};

const passesMainFilter = (
    group: InventoryGroup,
    main: InventoryMainFilterEnum,
): boolean => {
    switch (main) {
        case InventoryMainFilterEnum.FloorItems:
            return !group.isWallItem;
        case InventoryMainFilterEnum.WallItems:
            return group.isWallItem && !isRoomLayout(group);
        case InventoryMainFilterEnum.RoomLayout:
            return isRoomLayout(group);
        default:
            return true;
    }
};

/*
 * Furni data is `undefined` until the 39 MB furnidata stream lands (and for a sprite id
 * the hotel never published). Every branch that needs it says so rather than assuming,
 * so an early-opened strip filters conservatively instead of throwing.
 */
const passesTypeFilter = (
    group: InventoryGroup,
    data: IFurnitureData | undefined,
    type: InventoryTypeFilterEnum,
): boolean => {
    const item = topItem(group);

    switch (type) {
        case InventoryTypeFilterEnum.Sittable:
            return !!data?.canSitOn;
        case InventoryTypeFilterEnum.Layable:
            return !!data?.canLayOn;
        case InventoryTypeFilterEnum.TilesOrRugs:
            return !!data && isTilesOrRugs(data);
        case InventoryTypeFilterEnum.Ltd:
            return !!item && item.stuffData.uniqueNumber > 0;
        case InventoryTypeFilterEnum.Wired:
            return (
                !!data &&
                (data.className.startsWith('wf_') || data.category.startsWith('wired_'))
            );
        case InventoryTypeFilterEnum.CreditFurni:
            return (
                group.category === FurnitureSpecialType.CreditFurni ||
                !!data?.className.startsWith('CF_')
            );
        case InventoryTypeFilterEnum.Clothes:
            return group.category === FurnitureSpecialType.FigurePurchasableSet;
        case InventoryTypeFilterEnum.PetFood:
            return (
                !!data &&
                (data.className.startsWith('petfood') || data.furniLine === 'pet_food')
            );
        case InventoryTypeFilterEnum.Tradable:
            return !!item?.isTradeable;
        case InventoryTypeFilterEnum.NonTradable:
            return !!item && !item.isTradeable;
        case InventoryTypeFilterEnum.Recyclable:
            return !!item?.isRecyclable;
        case InventoryTypeFilterEnum.Windows:
            return (
                !!data &&
                (data.className.startsWith('window_') ||
                    data.furniLine === 'windows' ||
                    data.category === 'window')
            );
        case InventoryTypeFilterEnum.Dimmers:
            return (
                !!data &&
                (data.className.startsWith('dimmer_') ||
                    data.category === 'dimmer' ||
                    data.furniLine === 'dimmers')
            );
        case InventoryTypeFilterEnum.Stickies:
            return group.category === FurnitureSpecialType.PostIt;
        case InventoryTypeFilterEnum.Paintings:
            return !!data?.className.startsWith('diamond_painting');
        case InventoryTypeFilterEnum.Floors:
            return group.category === FurnitureSpecialType.Floor;
        case InventoryTypeFilterEnum.Wallpapers:
            return group.category === FurnitureSpecialType.WallPaper;
        case InventoryTypeFilterEnum.Landscape:
            return group.category === FurnitureSpecialType.Landscape;
        default:
            return true;
    }
};

/** `FurniGridView.passFilter`, minus the search half: placement, then type. */
export const passesInventoryFilter = (
    group: InventoryGroup,
    data: IFurnitureData | undefined,
    main: InventoryMainFilterEnum,
    type: InventoryTypeFilterEnum,
): boolean => passesMainFilter(group, main) && passesTypeFilter(group, data, type);
