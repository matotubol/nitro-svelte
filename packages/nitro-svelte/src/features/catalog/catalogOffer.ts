import type {
    ICatalogOffer,
    ICatalogPage,
    ICatalogProduct,
    IFurnitureData,
} from '@nitrodevco/nitro-api';
import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';

import { furniData } from '#base/core/furniData.state.svelte';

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
    readonly furnitureData: IFurnitureData;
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
    readonly acceptSeasonCurrencyAsCredits: boolean;
};

/*
 * `stripAddonProducts` — a bundle's badge, effect and the shared "club sofa" sprite ride
 * along with the thing being sold and must never become the tile's artwork. A single
 * product offer keeps whatever it is, addon or not.
 */
const ADDON_CLASS_ID = 108;

const isAddonProduct = (product: CatalogProduct): boolean =>
    product.productType === FurnitureTypeEnum.Badge ||
    product.productType === FurnitureTypeEnum.Effect ||
    product.classId === ADDON_CLASS_ID;

const headlineProduct = (
    products: readonly CatalogProduct[],
): CatalogProduct | undefined => {
    if (products.length === 1) return products[0];

    return products.find(product => !isAddonProduct(product));
};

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

const toProduct = (
    product: ICatalogProduct,
    localizedName: string,
): CatalogProduct | undefined => {
    const furnitureData = furnitureDataFor(product.spriteId, product.productType);

    if (!furnitureData) return undefined;

    return {
        productType: product.productType,
        classId: product.spriteId,
        extraParam: product.extraParam,
        productCount: product.quantity,
        name: localizedName || furnitureData.localizedName,
        furnitureData,
        isUnique: product.isUnique,
        uniqueSize: product.uniqueSize,
        uniqueLeft: product.uniqueRemaining,
    };
};

/*
 * The seam: called by the handlers, never by a view. Undefined for an offer this client
 * cannot draw — a badge-only offer, or one whose sprites are missing from furnidata.
 * Nitro-react keeps those and renders an empty cell where they land.
 */
export const toCatalogOffer = (offer: ICatalogOffer): CatalogOffer | undefined => {
    const localizedName = furniData.getProductData(offer.localizationId)?.name ?? '';
    const products: CatalogProduct[] = [];

    for (const source of offer.products) {
        const product = toProduct(source, localizedName);

        if (product) products.push(product);
    }

    const product = headlineProduct(products);

    if (!product) return undefined;

    return {
        offerId: offer.id,
        localizationId: offer.localizationId,
        name: product.name || offer.localizationId,
        priceInCredits: offer.costCredits,
        priceInActivityPoints: offer.costCurrency,
        priceInSilver: offer.costSilver,
        activityPointType: offer.costCurrencyType,
        isRentOffer: offer.rentable,
        clubLevel: offer.clubLevel,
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
        acceptSeasonCurrencyAsCredits: page.acceptSeasonCurrencyAsCredits,
    };
};

/*
 * The page search box. Nitro-react wires a box that filters nothing; a page can list
 * two hundred offers, so it filters here — against every product name in the offer,
 * because a bundle is found by what is inside it as often as by its own title.
 */
export const filterCatalogOffers = (
    offers: readonly CatalogOffer[],
    searchText: string,
): readonly CatalogOffer[] => {
    const needle = searchText.trim().toLowerCase();

    if (!needle.length) return offers;

    return offers.filter(
        offer =>
            offer.name.toLowerCase().includes(needle) ||
            offer.products.some(product => product.name.toLowerCase().includes(needle)),
    );
};
