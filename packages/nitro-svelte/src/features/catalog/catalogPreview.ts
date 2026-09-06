import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import type { AvatarGenderType, IFigureData } from '@nitrodevco/nitro-api';
import type { ProductPreviewContent } from '@nitrodevco/nitro-renderer';
import { clothingFigure } from '#base/core/clothing/clothingFigure';
import type { CatalogProduct } from './catalogOffer';

export function catalogPreviewContent(
    product: CatalogProduct,
    figure: string,
    gender: AvatarGenderType,
    data: IFigureData,
): ProductPreviewContent | undefined {
    if (product.productType === FurnitureTypeEnum.Effect)
        return figure
            ? { kind: 'avatar', figure, gender, effectId: product.classId }
            : undefined;
    if (product.productType === FurnitureTypeEnum.Floor) {
        if (Number(product.furnitureData?.specialType) === 23) {
            const dressed = clothingFigure(
                figure,
                gender,
                product.furnitureData?.customParams ?? '',
                data,
            );
            return figure
                ? { kind: 'avatar', figure: dressed ?? figure, gender, effectId: 0 }
                : undefined;
        }
        return {
            kind: 'floor',
            classId: product.classId,
            extraParam: product.extraParam,
        };
    }
    if (product.productType === FurnitureTypeEnum.Wall) {
        switch (product.furnitureData?.className) {
            case 'floor':
                return { kind: 'surface', floor: product.extraParam };
            case 'wallpaper':
                return { kind: 'surface', wall: product.extraParam };
            case 'landscape':
                return { kind: 'surface', landscape: product.extraParam };
        }
        return {
            kind: 'wall',
            classId: product.classId,
            extraParam: product.extraParam,
        };
    }
}
