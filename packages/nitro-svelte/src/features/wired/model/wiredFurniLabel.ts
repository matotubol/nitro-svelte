import { FurnitureTypeEnum, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

import { furniData } from '#base/core/furniData.state.svelte';
import { furnitureIconUrl } from '#base/core/stage/furnitureIcon';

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
