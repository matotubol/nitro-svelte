import { FurnitureTypeEnum, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { furnitureIconUrl } from '#base/runtime/stage/furnitureIcon';

import type { WiredSubject } from './wiredSubject';

/*
 * What a picked piece of furniture is called and what it looks like (D-W23). The editor
 * shows the same name and the same icon the catalog and the inventory do, off the same
 * furnidata rows — an author picked a teleporter, not #8812.
 */

/** A furniture type as the editor lists it. */
export type WiredFurniLabel = {
    readonly name: string;
    readonly iconUrl: string | undefined;
};

/**
 * The type's name and icon. Floor and wall ids are separate spaces, so the category
 * picks the table; a type furnidata has no row for keeps its number, which is still more
 * than nothing while the 39 MB download is in flight.
 */
/**
 * What one picked member is called in a chip: a furniture snapshot by its type, a type by
 * its name, a tile by its coordinates, a player by their id.
 */
export const pickedMemberLabel = (
    form: WiredSubject['form'],
    member: unknown,
): WiredFurniLabel => {
    if (form === 'definition' && typeof member === 'number') {
        return furniLabel(member, RoomObjectCategoryEnum.Floor);
    }

    if (typeof member === 'number')
        return { name: `#${String(member)}`, iconUrl: undefined };

    const record =
        typeof member === 'object' && member !== null
            ? (member as Record<string, unknown>)
            : undefined;

    if (record && typeof record.furniId === 'number') {
        return furniLabel(
            typeof record.definitionId === 'number' ? record.definitionId : 0,
            RoomObjectCategoryEnum.Floor,
        );
    }

    if (record && typeof record.x === 'number' && typeof record.y === 'number') {
        return { name: `${String(record.x)}, ${String(record.y)}`, iconUrl: undefined };
    }

    return { name: JSON.stringify(member), iconUrl: undefined };
};

export const furniLabel = (
    definitionId: number,
    category: RoomObjectCategoryEnum,
): WiredFurniLabel => {
    const isWall = category === RoomObjectCategoryEnum.Wall;
    const data = isWall
        ? furniData.getWallItem(definitionId)
        : furniData.getFloorItem(definitionId);

    return {
        name: data?.localizedName ?? `#${String(definitionId)}`,
        iconUrl: furnitureIconUrl(
            isWall ? FurnitureTypeEnum.Wall : FurnitureTypeEnum.Floor,
            definitionId,
            '',
            data,
        ),
    };
};
