import { FurnitureSpecialType, type IFurnitureData } from '@nitrodevco/nitro-api';

export const catalogHorseFigure = '15 2 ffffff 0';

export function customizedPetFigure(
    furniture: IFurnitureData,
    shampooPalette: (type: number, tag: string) => number | undefined,
): string | undefined {
    const [rawType, a, b = '', c = ''] = furniture.customParams.trim().split(/\s+/);
    if (!/^\d+$/.test(rawType) || !a) return undefined;
    const type = Number(rawType);
    if (furniture.specialType === FurnitureSpecialType.PetShampoo) {
        const palette = shampooPalette(type, a);
        if (palette === undefined) return undefined;
        return type + ' ' + palette + ' ffffff 0';
    }
    if (
        ![
            FurnitureSpecialType.PetCustomPart,
            FurnitureSpecialType.PetCustomPartShampoo,
            FurnitureSpecialType.PetSaddle,
        ].includes(furniture.specialType)
    )
        return undefined;
    const layers = a.split(',');
    const dyes = furniture.specialType === FurnitureSpecialType.PetCustomPartShampoo;
    const parts = dyes ? layers.map(() => '-1') : b.split(',');
    const palettes = (dyes ? b : c).split(',');
    if (parts.length !== layers.length || palettes.length !== layers.length)
        return undefined;
    const values = layers.flatMap((layer, index) => [
        layer,
        parts[index],
        palettes[index],
    ]);
    if (!values.every(value => /^-?\d+$/.test(value))) return undefined;
    return [type, 2, 'ffffff', layers.length, ...values].join(' ');
}
