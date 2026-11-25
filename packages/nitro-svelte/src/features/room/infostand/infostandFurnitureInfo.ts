import {
    GetObjectDataForFlags,
    type ObjectDataFlagsEnum,
    type IObjectData,
} from '@nitrodevco/nitro-api';
import { RoomObjectCategoryEnum, RoomObjectVariableEnum } from '@nitrodevco/nitro-api';
import type { RoomStage } from '@nitrodevco/nitro-renderer';

import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

export type RoomFurniInfo = {
    name: string;
    description: string;
    ownerId: number;
    ownerName: string;
    purchaseOfferId?: number;
    expirySeconds?: number;
    typeId: number;
    objectId: number;
    objectData?: IObjectData;
    extras?: number;
    type: string;
    category: RoomObjectCategoryEnum;
    usagePolicy: number;
    direction: number;
    state: number;
    color: number;
};

const POSTER_PREFIX = 'poster';

/*
 * Everything the infostand shows about one furni. A plain function called from a
 * $derived: the object model is not reactive, so what re-runs it is the selection moving
 * or furnidata landing, both of which the caller reads.
 */
export const readFurniInfo = (
    stage: RoomStage,
    objectId: number,
    category: RoomObjectCategoryEnum,
): RoomFurniInfo | undefined => {
    const handle = stage.objects.get(category, objectId);

    if (!handle) return undefined;

    // 0 is not a furnidata id, so a missing type falls through to blank texts
    const typeId =
        handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureTypeId) ?? 0;
    const format = handle.getModelValue<ObjectDataFlagsEnum>(
        RoomObjectVariableEnum.FurnitureDataFormat,
    );
    const objectData = format === undefined ? undefined : GetObjectDataForFlags(format);
    objectData?.initializeFromRoomObjectModel(handle.model);
    // Floor and wall ids are separate spaces, so the category picks the table.
    const data =
        category === RoomObjectCategoryEnum.Wall
            ? furniData.getWallItem(typeId)
            : furniData.getFloorItem(typeId);
    const info: RoomFurniInfo = {
        name: '',
        description: '',
        ownerId:
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureOwnerId) ?? 0,
        ownerName:
            handle.getModelValue<string>(RoomObjectVariableEnum.FurnitureOwnerName) ??
            '',
        purchaseOfferId: data?.purchaseOfferId,
        expirySeconds: handle.getModelValue<number>(
            RoomObjectVariableEnum.FurnitureExpiryTime,
        ),
        typeId,
        objectId,
        objectData: objectData ?? undefined,
        extras: handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureExtras),
        type: handle.type,
        category,
        usagePolicy:
            handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureUsagePolicy) ??
            0,
        direction: handle.direction.x,
        state: handle.state,
        color: handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureColor) ?? 0,
    };

    // posters have no furnidata row: their texts are keyed by the number in the class name
    if (handle.type.indexOf(POSTER_PREFIX) === 0) {
        const posterId = handle.type.slice(POSTER_PREFIX.length);

        info.name = i18n.t(`poster_${posterId}_name`, '');
        info.description = i18n.t(`poster_${posterId}_desc`, '');

        return info;
    }

    info.name = data?.localizedName ?? '';
    info.description = data?.description ?? '';

    return info;
};
