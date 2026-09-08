import {
    GetObjectDataForFlags,
    ObjectDataFlagsEnum,
    RoomGeometryScaleType,
    RoomObjectCategoryEnum,
    RoomObjectUserTypeName,
    RoomObjectUserTypeUtils,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type { RoomObjectHandle, SnapshotRequest } from '@nitrodevco/nitro-renderer';
import { GetRoomContentLoader, PetFigureData } from '@nitrodevco/nitro-renderer';

import type { BuildInsert } from '../roomBuild.state.svelte';

/*
 * What the mover icon should be a picture of: either an item already standing in the
 * room, or one still in the inventory where only a type id exists.
 *
 * MISPLACED — these read model values off a handle, so by PACKAGE-CONTRACT.md's
 * placement question 2 they belong in the renderer as
 * `snapshots.requestForObject(objectId, category)`. Moving them needs a renderer edit.
 */

/** The live object's own appearance, for a drag that started in the room. */
export const iconRequestForObject = (handle: RoomObjectHandle): SnapshotRequest => {
    const request: SnapshotRequest = {
        type: handle.type,
        direction: 0,
        scale: RoomGeometryScaleType.Icon,
    };

    switch (handle.category) {
        case RoomObjectCategoryEnum.Floor:
        case RoomObjectCategoryEnum.Wall: {
            // an object still swapping in its content carries neither key yet
            request.value = String(
                handle.getModelValue<number>(RoomObjectVariableEnum.FurnitureColor) ??
                    0,
            );
            request.extras = handle.getModelValue<number>(
                RoomObjectVariableEnum.FurnitureExtras,
            );

            const format = handle.getModelValue<ObjectDataFlagsEnum>(
                RoomObjectVariableEnum.FurnitureDataFormat,
            );

            // no format at all means no stuff data to replay
            if (format !== undefined && format !== ObjectDataFlagsEnum.Legacy) {
                const data = GetObjectDataForFlags(format);

                if (data) {
                    data.initializeFromRoomObjectModel(handle.model);

                    request.objectData = data;
                }
            }

            break;
        }
        case RoomObjectCategoryEnum.Unit:
            request.value = handle.getModelValue<string>(RoomObjectVariableEnum.Figure);
            break;
    }

    return request;
};

/** No object exists yet, so the icon is built from the catalog/inventory type. */
export const iconRequestForInsert = (
    insert: BuildInsert,
): SnapshotRequest | undefined => {
    const loader = GetRoomContentLoader();
    const value = insert.instanceData ?? '';
    const posture = insert.posture ?? '';

    if (insert.category === RoomObjectCategoryEnum.Unit) {
        const type = RoomObjectUserTypeUtils.getAvatarTypeName(insert.typeId);

        if (!type) return undefined;

        // a pet's species lives inside its figure string, not in the type id
        const resolved =
            type === RoomObjectUserTypeName.Pet
                ? loader.getPetNameForType(new PetFigureData(value).typeId)
                : type;

        if (!resolved) return undefined;

        // avatars are drawn at room scale: an icon-scale figure is unreadable
        return {
            type: resolved,
            value,
            direction: 180,
            scale: RoomGeometryScaleType.ZoomedIn,
            posture,
        };
    }

    const isWall = insert.category === RoomObjectCategoryEnum.Wall;
    const type = isWall
        ? loader.getFurnitureWallNameForTypeId(insert.typeId)
        : loader.getFurnitureFloorNameForTypeId(insert.typeId);

    if (!type) return undefined;

    const colorIndex = isWall
        ? loader.getFurnitureWallColorIndex(insert.typeId)
        : loader.getFurnitureFloorColorIndex(insert.typeId);

    return {
        type,
        value: colorIndex.toString(),
        direction: 0,
        scale: RoomGeometryScaleType.Icon,
        posture,
    };
};
