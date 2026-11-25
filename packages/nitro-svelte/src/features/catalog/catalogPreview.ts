import { FurnitureSpecialType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import type { AvatarGenderType, IFigureData, IObjectData } from '@nitrodevco/nitro-api';
import type { ProductPreviewContent } from '@nitrodevco/nitro-renderer';
import { clothingFigure } from '#base/features/clothing/api';
import type { CatalogProduct } from './catalogOffer';

export function catalogPreviewContent(
    product: CatalogProduct,
    figure: string,
    gender: AvatarGenderType,
    data: IFigureData,
    objectData?: IObjectData,
): ProductPreviewContent | undefined {
    if (product.productType === FurnitureTypeEnum.Effect)
        return figure
            ? { kind: 'avatar', figure, gender, effectId: product.classId }
            : undefined;
    if (!product.furnitureData) return undefined;
    if (product.productType === FurnitureTypeEnum.Floor) {
        if (
            product.furnitureData.specialType ===
            FurnitureSpecialType.FigurePurchasableSet
        ) {
            const dressed = clothingFigure(
                figure,
                gender,
                product.furnitureData.customParams,
                data,
            );
            return figure
                ? { kind: 'avatar', figure: dressed ?? figure, gender, effectId: 0 }
                : undefined;
        }
        return {
            kind: 'floor',
            objectData,
            classId: product.classId,
            extraParam: product.extraParam,
        };
    }
    if (product.productType === FurnitureTypeEnum.Wall) {
        switch (product.furnitureData.className) {
            case 'floor':
                return { kind: 'surface', floor: product.extraParam };
            case 'wallpaper':
                return { kind: 'surface', wall: product.extraParam };
            case 'landscape':
                return { kind: 'surface', landscape: product.extraParam };
        }
        return {
            kind: 'wall',
            objectData,
            classId: product.classId,
            extraParam: product.extraParam,
        };
    }
}
