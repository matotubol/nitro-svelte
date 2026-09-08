import { AvatarGenderType, type IFigureData } from '@nitrodevco/nitro-api';

/** Apply product sets in source order, retaining the outfit's other sets and colors. */
export function clothingFigure(
    figure: string,
    gender: AvatarGenderType,
    customParams: string,
    data: IFigureData,
): string | undefined {
    const parts = new Map(
        figure.split('.').map(segment => [segment.split('-')[0], segment]),
    );
    let recognized = false;
    for (const token of customParams.split(',')) {
        if (!/^\d+$/.test(token.trim())) continue;
        const id = Number(token);
        for (const type of data.setTypes ?? []) {
            // The renderer replaces duplicate definitions within a set type.
            const set = new Map((type.sets ?? []).map(set => [set.id, set])).get(id);
            if (!set) continue;
            recognized = true;
            if (
                set.gender &&
                set.gender !== AvatarGenderType.Unisex &&
                set.gender !== gender
            )
                break;
            const colors = parts.get(type.type)?.split('-').slice(2) ?? [];
            parts.set(type.type, [type.type, id, ...colors].join('-'));
            break;
        }
    }
    return recognized ? [...parts.values()].join('.') : undefined;
}

export const uniqueClothingValues = <T>(values: readonly T[]): T[] => [
    ...new Set(values),
];
