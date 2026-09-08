import type { IFurnitureData } from '@nitrodevco/nitro-api';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import { GetNitroStage } from '@nitrodevco/nitro-renderer';

import { config } from '#base/runtime/config/config.state.svelte';

/*
 * The icon a piece of furniture is listed with — the catalog grid, the purchase
 * confirmation and (later) the inventory all draw the same one, so the lookup is a stage
 * primitive rather than a catalog detail.
 *
 * Floor and most wall items answer from the asset collection the renderer already has;
 * the three room surfaces (floor, wallpaper, landscape) have no object to snapshot at
 * all and are named directly out of the hotel's catalog asset folder instead.
 */
const themedSurfaceIconName = (
    className: string,
    extraParam: string,
): string | undefined => {
    switch (className) {
        case 'floor':
            return `th_floor_${extraParam}`;
        case 'wallpaper':
            return `th_wall_${extraParam}`;
        case 'landscape':
            return `th_landscape_${extraParam.replace('.', '_')}_001`;
        default:
            return undefined;
    }
};

/** Undefined, not '': products without artwork (badges, effects) genuinely have none. */
export const furnitureIconUrl = (
    productType: FurnitureTypeEnum,
    classId: number,
    extraParam: string,
    furnitureData: IFurnitureData | undefined,
): string | undefined => {
    switch (productType) {
        case FurnitureTypeEnum.Effect:
            return `/assets/flash/avatareditor/effects/${classId}.png`;
        case FurnitureTypeEnum.Floor:
            return GetNitroStage().snapshots.getFurnitureFloorIconUrl(classId);
        case FurnitureTypeEnum.Wall: {
            const iconName = furnitureData
                ? themedSurfaceIconName(furnitureData.className, extraParam)
                : undefined;
            const assetUrl = config.getString('asset.urls.catalog.thumbnails');

            if (iconName && assetUrl) return assetUrl.replace('%name%', iconName);

            return GetNitroStage().snapshots.getFurnitureWallIconUrl(
                classId,
                extraParam,
            );
        }
        default:
            return undefined;
    }
};
