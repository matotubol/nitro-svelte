import { FurnitureSpecialType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import type { CatalogOffer } from '../catalogOffer';
import { resolveCatalogLayout } from './catalogPageLayouts';
import { isClubOffer } from './clubOffer';

export function canWrapCatalogGift(offer: CatalogOffer, quantity: number): boolean {
    return offer.giftable && !offer.isRentOffer && quantity === 1;
}

/** Keep checkout aligned with the grants Turbo can settle on each layout. */
export function canPurchaseCatalogOffer(
    layoutCode: string,
    offer: CatalogOffer,
): boolean {
    const policy = resolveCatalogLayout(layoutCode)?.policy;
    if (policy === 'guild') {
        const product = offer.product;
        const terminal = product.furnitureData?.className === 'guild_forum';
        return (
            !offer.isSoldOut &&
            offer.products.length === 1 &&
            product.productType === FurnitureTypeEnum.Floor &&
            Number(product.furnitureData?.specialType) ===
                FurnitureSpecialType.GuildFurni &&
            (layoutCode === 'guild_forum'
                ? terminal && product.productCount === 1
                : !terminal)
        );
    }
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
