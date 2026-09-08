import type {
    ICatalogOffer,
    ICatalogProduct,
    IFurnitureData,
    IProductData,
} from '@nitrodevco/nitro-api';
import { FurnitureSpecialType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it } from 'vitest';

import { furniData } from '#base/runtime/assets/furniData.state.svelte';

import { toCatalogOffer } from '../catalogOffer';
import { filterPageOffers } from '../catalogSearch';

const furniture = (id: number, localizedName: string): IFurnitureData => ({
    type: FurnitureTypeEnum.Floor,
    id,
    fullName: `furni_${id}`,
    className: `furni_${id}`,
    category: '',
    localizedName,
    description: '',
    revision: 0,
    tileSizeX: 1,
    tileSizeY: 1,
    tileSizeZ: 0,
    colors: [],
    hasIndexedColor: false,
    colorIndex: 0,
    adUrl: '',
    purchaseOfferId: -1,
    purchaseCouldBeUsedForBuyout: false,
    rentOfferId: -1,
    rentCouldBeUsedForBuyout: false,
    availableForBuildersClub: false,
    customParams: '',
    specialType: FurnitureSpecialType.Default,
    canStandOn: false,
    canSitOn: false,
    canLayOn: false,
    excludeDynamic: false,
    furniLine: '',
    environment: '',
    rare: false,
    isExternalImage: false,
});

const wireProduct = (overrides: Partial<ICatalogProduct> = {}): ICatalogProduct => ({
    productType: FurnitureTypeEnum.Floor,
    spriteId: 1,
    extraParam: '',
    quantity: 1,
    isUnique: false,
    uniqueSize: 0,
    uniqueRemaining: 0,
    ...overrides,
});

const wireOffer = (overrides: Partial<ICatalogOffer> = {}): ICatalogOffer => ({
    id: 500,
    localizationId: 'sofa_offer',
    rentable: false,
    costCredits: 5,
    costCurrency: 0,
    costCurrencyType: 0,
    costSilver: 0,
    canGift: true,
    products: [wireProduct()],
    clubLevel: 0,
    canBundle: false,
    unknown1: false,
    previewImage: '',
    ...overrides,
});

const productData = (code: string, name: string): IProductData => ({
    code,
    name,
    description: '',
});

afterEach(() => {
    furniData.floorItems = {};
    furniData.wallItems = {};
    furniData.productData = {};
});

describe('catalog offer seam', () => {
    it('retains effect offers without furniture data and safely filters them', () => {
        const effect = toCatalogOffer(
            wireOffer({
                products: [
                    wireProduct({ productType: FurnitureTypeEnum.Effect, spriteId: 1 }),
                ],
            }),
        );
        expect(effect?.product.productType).toBe(FurnitureTypeEnum.Effect);
        expect(effect?.product.furnitureData).toBeUndefined();
        expect(
            filterPageOffers([effect!], {
                scope: 'page',
                text: '',
                filters: { furnitureCategories: ['chair'] },
            }),
        ).toEqual([]);
    });
    it('resolves a product against furnidata and names it from the product data', () => {
        furniData.floorItems = { 1: furniture(1, 'Plain sofa') };
        furniData.productData = { sofa_offer: productData('sofa_offer', 'Red sofa') };

        const offer = toCatalogOffer(wireOffer());

        expect(offer?.name).toBe('Red sofa');
        expect(offer?.product.classId).toBe(1);
    });

    it('falls back to the furniture name when the offer has no product data', () => {
        furniData.floorItems = { 1: furniture(1, 'Plain sofa') };

        expect(toCatalogOffer(wireOffer())?.name).toBe('Plain sofa');
    });

    it('drops an offer whose sprites furnidata cannot resolve', () => {
        expect(toCatalogOffer(wireOffer())).toBeUndefined();
    });

    it('drops a badge-only offer: it has no furniture to draw', () => {
        const offer = wireOffer({
            products: [
                wireProduct({
                    productType: FurnitureTypeEnum.Badge,
                    spriteId: -1,
                    extraParam: 'ACH_X1',
                }),
            ],
        });

        expect(toCatalogOffer(offer)).toBeUndefined();
    });

    it('never lets a bundle addon become the headline product', () => {
        furniData.floorItems = {
            1: furniture(1, 'Club sofa'),
            2: furniture(2, 'Rare dragon'),
        };

        const offer = toCatalogOffer(
            wireOffer({
                products: [
                    wireProduct({ spriteId: 1, quantity: 1 }),
                    wireProduct({ spriteId: 2, quantity: 1 }),
                ],
            }),
        );

        expect(offer?.products).toHaveLength(2);
        expect(offer?.product.classId).toBe(1);
    });

    it('keeps a lone addon as the headline — a one-product offer is what it is', () => {
        const effect = furniture(108, 'Sparkle effect');

        furniData.floorItems = { 108: effect };

        const offer = toCatalogOffer(
            wireOffer({ products: [wireProduct({ spriteId: 108 })] }),
        );

        expect(offer?.product.classId).toBe(108);
    });

    it('marks a limited edition with none left as sold out', () => {
        furniData.floorItems = { 1: furniture(1, 'Golden throne') };

        const soldOut = toCatalogOffer(
            wireOffer({
                products: [
                    wireProduct({ isUnique: true, uniqueSize: 10, uniqueRemaining: 0 }),
                ],
            }),
        );
        const available = toCatalogOffer(
            wireOffer({
                products: [
                    wireProduct({ isUnique: true, uniqueSize: 10, uniqueRemaining: 3 }),
                ],
            }),
        );

        expect(soldOut?.isSoldOut).toBe(true);
        expect(available?.isSoldOut).toBe(false);
    });
});

describe('catalog page filter', () => {
    const offerNamed = (id: number, name: string) => {
        furniData.floorItems = { ...furniData.floorItems, [id]: furniture(id, name) };

        return toCatalogOffer(
            wireOffer({ id, products: [wireProduct({ spriteId: id })] }),
        );
    };

    it('finds an offer by its own name, case-insensitively', () => {
        const sofa = offerNamed(1, 'Red Sofa');
        const lamp = offerNamed(2, 'Desk lamp');

        expect(sofa && lamp).toBeDefined();
        expect(
            filterPageOffers([sofa!, lamp!], { scope: 'page', text: 'sofa' }),
        ).toEqual([sofa]);
    });

    it('finds a bundle by what is inside it', () => {
        furniData.floorItems = {
            1: furniture(1, 'Starter pack'),
            2: furniture(2, 'Pink rug'),
        };

        const bundle = toCatalogOffer(
            wireOffer({
                products: [wireProduct({ spriteId: 1 }), wireProduct({ spriteId: 2 })],
            }),
        );

        expect(bundle).toBeDefined();
        expect(filterPageOffers([bundle!], { scope: 'page', text: 'rug' })).toEqual([
            bundle,
        ]);
    });

    it('returns the list untouched when the box is empty or only spaces', () => {
        const sofa = offerNamed(1, 'Red Sofa');
        const offers = [sofa!];

        expect(filterPageOffers(offers, { scope: 'page', text: '   ' })).toBe(offers);
    });
});

describe('typed catalog product filters', () => {
    it('requires one product to satisfy all requested filters in a bundle', () => {
        furniData.floorItems = {
            1: {
                ...furniture(1, 'Clothing'),
                specialType: FurnitureSpecialType.FigurePurchasableSet,
                category: 'wearable',
            },
            2: { ...furniture(2, 'Chair'), category: 'seating' },
        };
        const bundle = toCatalogOffer(
            wireOffer({
                products: [wireProduct({ spriteId: 1 }), wireProduct({ spriteId: 2 })],
            }),
        )!;
        expect(
            filterPageOffers([bundle], {
                scope: 'page',
                text: '',
                filters: {
                    furnitureCategories: ['wearable'],
                    specialTypes: [FurnitureSpecialType.FigurePurchasableSet],
                },
            }),
        ).toEqual([bundle]);
        expect(
            filterPageOffers([bundle], {
                scope: 'page',
                text: '',
                filters: {
                    furnitureCategories: ['seating'],
                    specialTypes: [FurnitureSpecialType.FigurePurchasableSet],
                },
            }),
        ).toEqual([]);
        expect(
            filterPageOffers([bundle], {
                scope: 'page',
                text: '',
                filters: {
                    productTypes: [FurnitureTypeEnum.Wall],
                },
            }),
        ).toEqual([]);
        expect(
            filterPageOffers([bundle], { scope: 'catalog', text: 'missing' }),
        ).toEqual([bundle]);
    });
});
