import {
    FurniturePlacementError,
    InventoryMainFilterEnum,
    InventoryTypeFilterEnum,
    MapDataType,
} from '@nitrodevco/nitro-api';

import { i18n } from '#base/core/i18n.state.svelte';

import type { InventoryGroup } from './inventoryGroup';
import type { InventoryItem } from './inventoryItem';

/*
 * Every string the strip shows. Kept together because they all resolve through the same
 * external text file and all fall back the same way — a hotel whose texts predate a key
 * gets English here rather than a raw key on screen.
 */

/** `roomitem.name.<id>` / `wallitem.name.<id>` — the furni line's own localized name. */
export const groupName = (group: InventoryGroup | undefined): string =>
    group
        ? i18n.t(`${group.isWallItem ? 'wallitem' : 'roomitem'}.name.${group.spriteId}`)
        : '';

export const groupDescription = (group: InventoryGroup | undefined): string =>
    group
        ? i18n.t(`${group.isWallItem ? 'wallitem' : 'roomitem'}.desc.${group.spriteId}`)
        : '';

/*
 * `FurniView.updateActionView`: an `external_image_wallitem` shows the caption its photo
 * was taken with — `stuffData.getJSONValue("m")` — because the furni line's description
 * is the same sentence for every photo ever taken.
 */
export const photoCaption = (item: InventoryItem | undefined): string => {
    if (!(item?.stuffData instanceof MapDataType)) return '';

    return item.stuffData.getValue('m') ?? '';
};

/*
 * `furni_extra`: the original shows `inventory.rarity` for a rarity-stamped item and
 * `inventory.chest_name` for a chest. Only the rarity half is portable — `chestName` has
 * no counterpart on `IObjectData` — so a chest says nothing rather than the wrong thing.
 *
 * `rarityLevel` already answers -1 for every data type that has no rarity at all, which
 * is the whole gate: no `instanceof` needed, and a malformed level parses to NaN and
 * fails the same comparison.
 */
export const rarityLabel = (item: InventoryItem | undefined): string => {
    const level = item?.stuffData.rarityLevel ?? -1;

    if (!(level >= 0)) return '';

    return i18n.t('inventory.rarity', `Rarity level ${level}`, {
        rarity: String(level),
    });
};

/*
 * `FurniView.getMainFilterLabel` / `getTypeFilterLabel` resolve
 * `inventory.furni.filter.main|type.<id>`. Hotels whose texts predate those keys still
 * carry several of the same labels under older ids, so each entry tries its legacy key
 * before the English default — that keeps the dropdowns localized on an out-of-date
 * text file instead of forcing English on the whole list.
 */
type FilterLabel = {
    readonly legacyKey?: string;
    readonly fallback: string;
};

const MAIN_LABELS: Record<InventoryMainFilterEnum, FilterLabel> = {
    [InventoryMainFilterEnum.All]: { fallback: 'All' },
    [InventoryMainFilterEnum.FloorItems]: {
        legacyKey: 'inventory.furni.tab.floor',
        fallback: 'Floor items',
    },
    [InventoryMainFilterEnum.WallItems]: {
        legacyKey: 'inventory.furni.tab.wall',
        fallback: 'Wall items',
    },
    [InventoryMainFilterEnum.RoomLayout]: { fallback: 'Room layout' },
};

const TYPE_LABELS: Record<InventoryTypeFilterEnum, FilterLabel> = {
    [InventoryTypeFilterEnum.Any]: {
        legacyKey: 'inventory.filter.option.everything',
        fallback: 'Any type',
    },
    [InventoryTypeFilterEnum.Sittable]: { fallback: 'Sittable' },
    [InventoryTypeFilterEnum.Layable]: { fallback: 'Layable' },
    [InventoryTypeFilterEnum.TilesOrRugs]: { fallback: 'Tiles / Rugs' },
    [InventoryTypeFilterEnum.Ltd]: { fallback: 'LTD' },
    [InventoryTypeFilterEnum.Wired]: {
        legacyKey: 'product.design.wired',
        fallback: 'Wired',
    },
    [InventoryTypeFilterEnum.CreditFurni]: {
        legacyKey: 'product.design.credit_furni',
        fallback: 'Credit furni',
    },
    [InventoryTypeFilterEnum.Clothes]: { legacyKey: 'clothes', fallback: 'Clothes' },
    [InventoryTypeFilterEnum.PetFood]: {
        legacyKey: 'product.design.pet_food',
        fallback: 'Pet food',
    },
    [InventoryTypeFilterEnum.Collectibles]: {
        legacyKey: 'inventory.collectibles',
        fallback: 'Collectibles',
    },
    [InventoryTypeFilterEnum.Tradable]: { fallback: 'Tradable' },
    [InventoryTypeFilterEnum.NonTradable]: { fallback: 'Not tradable' },
    [InventoryTypeFilterEnum.Recyclable]: { fallback: 'Recyclable' },
    [InventoryTypeFilterEnum.Windows]: {
        legacyKey: 'product.design.windows',
        fallback: 'Windows',
    },
    [InventoryTypeFilterEnum.Dimmers]: {
        legacyKey: 'product.design.dimmers',
        fallback: 'Dimmers',
    },
    [InventoryTypeFilterEnum.Stickies]: { fallback: 'Stickies' },
    [InventoryTypeFilterEnum.Paintings]: { fallback: 'Paintings' },
    [InventoryTypeFilterEnum.Floors]: {
        legacyKey: 'catalog.spaces.tab.floors',
        fallback: 'Floors',
    },
    [InventoryTypeFilterEnum.Wallpapers]: {
        legacyKey: 'inventory.furni.item.wallpaper.name',
        fallback: 'Wallpapers',
    },
    [InventoryTypeFilterEnum.Landscape]: {
        legacyKey: 'inventory.furni.item.landscape.name',
        fallback: 'Landscape',
    },
};

const resolve = (key: string, label: FilterLabel): string =>
    i18n.t(
        key,
        label.legacyKey ? i18n.t(label.legacyKey, label.fallback) : label.fallback,
    );

export const mainFilterLabel = (filter: InventoryMainFilterEnum): string =>
    resolve(`inventory.furni.filter.main.${filter}`, MAIN_LABELS[filter]);

export const typeFilterLabel = (filter: InventoryTypeFilterEnum): string =>
    resolve(`inventory.furni.filter.type.${filter}`, TYPE_LABELS[filter]);

/*
 * Why the place button is off. The original just greys the button out and says nothing;
 * a disabled control with no reason is the thing players file bug reports about, so each
 * rung of the guard ladder names itself. `NoItem` is the empty strip — there is no
 * button-shaped question to answer — and `None` never reaches here.
 */
export const placementHint = (error: FurniturePlacementError): string => {
    switch (error) {
        case FurniturePlacementError.NotInRoom:
            return i18n.t(
                'inventory.furni.place.notinroom',
                'Go into a room to place this',
            );
        case FurniturePlacementError.NoPermission:
            return i18n.t(
                'inventory.furni.place.norights',
                'You have no rights to decorate this room',
            );
        case FurniturePlacementError.RentedInRoom:
            return i18n.t(
                'inventory.furni.place.rented',
                'This rental is already standing in a room',
            );
        case FurniturePlacementError.UnsupportedType:
            return i18n.t(
                'inventory.furni.place.unsupported',
                'Floors, wallpapers and landscapes are applied from the room settings',
            );
        default:
            return '';
    }
};
