import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import type { CatalogOffer } from '../catalogOffer';
import { resolveCatalogLayout } from './catalogPageLayouts';
import { isClubOffer } from './clubOffer';

/** Keep checkout aligned with the grants Turbo can settle on each layout. */
export function canPurchaseCatalogOffer(
    layoutCode: string,
    offer: CatalogOffer,
): boolean {
    const policy = resolveCatalogLayout(layoutCode)?.policy;
    if (policy === 'membership') return isClubOffer(offer);
    return (
        policy === 'offers' &&
        !offer.isSoldOut &&
        offer.products.length > 0 &&
        offer.products.every(
            product =>
                product.productType === FurnitureTypeEnum.Floor ||
                product.productType === FurnitureTypeEnum.Wall ||
                product.productType === FurnitureTypeEnum.Effect,
        )
    );
}
