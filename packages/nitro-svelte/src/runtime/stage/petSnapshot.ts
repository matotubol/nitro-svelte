import { RoomGeometryScaleType, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
import {
    GetNitroStage,
    GetRoomContentLoader,
    PetFigureData,
} from '@nitrodevco/nitro-renderer';
import type { SnapshotImage } from '@nitrodevco/nitro-renderer';

/** Build the same whole-body pet portrait as the reception client's room widget. */
export async function renderPetSnapshot(
    figure: string,
    {
        direction = 90,
        scale = RoomGeometryScaleType.ZoomedIn,
        posture = 'std',
        headOnly = false,
    }: {
        direction?: number;
        scale?: RoomGeometryScaleType;
        posture?: string;
        headOnly?: boolean;
    } = {},
): Promise<SnapshotImage | undefined> {
    if (!figure) return undefined;

    const data = new PetFigureData(figure);
    const type = GetRoomContentLoader().getPetNameForType(data.typeId);
    if (!type) return undefined;

    return await GetNitroStage().snapshots.renderObjectImageUrl({
        type,
        category: RoomObjectCategoryEnum.Unit,
        value: headOnly
            ? data.figureString.replace(/^(\S+ \S+ \S+)/, '$1 head')
            : data.figureString,
        direction,
        scale,
        state: 0,
        posture,
    });
}

export const petShampooPalette = (type: number, tag: string): number | undefined =>
    GetRoomContentLoader()
        .getPetColorResultsForTag(type, tag)
        .find(color => color.breed === 1)?.id;
