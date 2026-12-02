import type {
    ICatalogOffer,
    ICatalogFrontPageItem,
    ICatalogPage,
    ICatalogProduct,
    IFurnitureData,
} from '@nitrodevco/nitro-api';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';

/*
 * What the catalog actually sells, resolved against furnidata once at the wire seam.
 * ICatalogOffer/ICatalogProduct stop at the handler: they name a sprite id, and every
 * view wants the furniture behind it.
 */
export type CatalogProduct = {
    readonly productType: FurnitureTypeEnum;
    readonly classId: number;
    readonly extraParam: string;
    readonly productCount: number;
    /** the product's own name, which is not the offer's when a bundle has several */
    readonly name: string;
    readonly furnitureData: IFurnitureData | undefined;
    readonly isUnique: boolean;
    readonly uniqueSize: number;
    readonly uniqueLeft: number;
};

export type CatalogOffer = {
    readonly offerId: number;
    readonly localizationId: string;
    readonly name: string;
    readonly priceInCredits: number;
    readonly priceInActivityPoints: number;
    readonly priceInSilver: number;
    readonly activityPointType: number;
    readonly isRentOffer: boolean;
    readonly clubLevel: number;
    readonly giftable: boolean;
    readonly bundlePurchaseAllowed: boolean;
    readonly products: readonly CatalogProduct[];
    /** what the tile draws and the confirmation names — never an addon badge or effect */
    readonly product: CatalogProduct;
    /** a limited edition whose run is gone: still listed, no longer buyable */
    readonly isSoldOut: boolean;
};

export type CatalogPage = {
    readonly pageId: number;
    readonly layoutCode: string;
    /** `catalog_header_*` art names, resolved against the hotel's catalog asset folder */
    readonly imageDatas: readonly string[];
    readonly textDatas: readonly string[];
    readonly offers: readonly CatalogOffer[];
    readonly frontPageItems: readonly ICatalogFrontPageItem[];
    readonly acceptSeasonCurrencyAsCredits: boolean;
};

// Badge add-ons and the ninja-disappear effect do not replace a bundle's furniture icon.
const isAddonProduct = (product: CatalogProduct): boolean =>
    product.productType === FurnitureTypeEnum.Badge ||
    product.productType === FurnitureTypeEnum.ChatStyle ||
    (product.productType === FurnitureTypeEnum.Effect && product.classId === 108);

const headlineProduct = (
    products: readonly CatalogProduct[],
): CatalogProduct | undefined => {
    if (products.length === 1) return products[0];

    return products.find(product => !isAddonProduct(product)) ?? products[0];
};

/** Separate products in a deal share one box icon. Add-on badges and effects do not change it. */
export const dealProductCount = (offer: CatalogOffer): number =>
    offer.products.filter(product => !isAddonProduct(product)).length;

const furnitureDataFor = (
    classId: number,
    productType: FurnitureTypeEnum,
): IFurnitureData | undefined => {
    switch (productType) {
        case FurnitureTypeEnum.Floor:
            return furniData.getFloorItem(classId);
        case FurnitureTypeEnum.Wall:
            return furniData.getWallItem(classId);
        default:
            return undefined;
    }
};

const toProduct = (product: ICatalogProduct, fallbackName: string): CatalogProduct => {
    const furnitureData = furnitureDataFor(product.spriteId, product.productType);

    const fallback =
        product.productType === FurnitureTypeEnum.Badge
            ? i18n.badgeName(product.extraParam)
            : product.productType === FurnitureTypeEnum.Effect
              ? i18n.t(`fx_${product.spriteId}`, `Effect ${product.spriteId}`)
              : fallbackName;

    return {
        productType: product.productType,
        classId: product.spriteId,
        extraParam: product.extraParam,
        productCount: product.quantity,
        name: furnitureData?.localizedName || furnitureData?.className || fallback,
        furnitureData,
        isUnique: product.isUnique,
        uniqueSize: product.uniqueSize,
        uniqueLeft: product.uniqueRemaining,
    };
};

export const toCatalogOffer = (offer: ICatalogOffer): CatalogOffer | undefined => {
    const localizedName = furniData.getProductData(offer.localizationId)?.name ?? '';
    const products = offer.products.map(source =>
        toProduct(source, localizedName || offer.localizationId),
    );
    const product = headlineProduct(products);

    if (!product) return undefined;

    return {
        offerId: offer.id,
        localizationId: offer.localizationId,
        name: localizedName || product.name || offer.localizationId,
        priceInCredits: offer.costCredits,
        priceInActivityPoints: offer.costCurrency,
        priceInSilver: offer.costSilver,
        activityPointType: offer.costCurrencyType,
        isRentOffer: offer.rentable,
        clubLevel: offer.clubLevel,
        giftable: offer.canGift,
        bundlePurchaseAllowed: offer.canBundle,
        products,
        product,
        isSoldOut: products.some(entry => entry.isUnique && entry.uniqueLeft <= 0),
    };
};

export const toCatalogPage = (page: ICatalogPage): CatalogPage => {
    const offers: CatalogOffer[] = [];

    for (const source of page.offers) {
        const offer = toCatalogOffer(source);

        if (offer) offers.push(offer);
    }

    return {
        pageId: page.pageId,
        layoutCode: page.layout,
        imageDatas: [...page.localization.imageDatas],
        textDatas: [...page.localization.textDatas],
        offers,
        frontPageItems: page.frontPageItems,
        acceptSeasonCurrencyAsCredits: page.acceptSeasonCurrencyAsCredits,
    };
};
