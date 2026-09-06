import type { ICatalogNode } from '@nitrodevco/nitro-api';
import { FurnitureSpecialType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it } from 'vitest';

import { user } from '#base/core/user/user.state.svelte';
import { wallet } from '#base/core/user/wallet.state.svelte';
import { connectionScope } from '#base/lib/Scope';

import { catalog } from '../catalog.state.svelte';
import type { CatalogTree } from '../catalogNode';
import { buildCatalogTree } from '../catalogNode';
import type { CatalogOffer, CatalogPage, CatalogProduct } from '../catalogOffer';

const wireNode = (
    pageName: string,
    overrides: Partial<ICatalogNode> = {},
): ICatalogNode => ({
    depth: 0,
    parent: undefined,
    isOpen: false,
    isActive: false,
    visible: true,
    icon: 1,
    pageId: -1,
    pageName,
    localization: '',
    offerIds: [],
    children: [],
    ...overrides,
});

/*
 * A tab whose first page is hidden, so the "drop into the first LISTED child" rule has
 * something to skip, and a branch deep enough to collapse.
 */
const tree = (): CatalogTree =>
    buildCatalogTree(
        wireNode('root', {
            children: [
                wireNode('shop', {
                    pageId: 1,
                    children: [
                        wireNode('hidden', { pageId: 2, visible: false }),
                        wireNode('sofas', {
                            pageId: 3,
                            children: [wireNode('rare', { pageId: 4 })],
                        }),
                    ],
                }),
                wireNode('pets', { pageId: 5 }),
            ],
        }),
    );

const product = (overrides: Partial<CatalogProduct> = {}): CatalogProduct => ({
    productType: FurnitureTypeEnum.Floor,
    classId: 1,
    extraParam: '',
    productCount: 1,
    name: 'Red sofa',
    furnitureData: {
        type: FurnitureTypeEnum.Floor,
        id: 1,
        fullName: 'sofa',
        className: 'sofa',
        category: '',
        localizedName: 'Red sofa',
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
    },
    isUnique: false,
    uniqueSize: 0,
    uniqueLeft: 0,
    ...overrides,
});

const offer = (overrides: Partial<CatalogOffer> = {}): CatalogOffer => {
    const products = overrides.products ?? [product()];

    return {
        offerId: 700,
        localizationId: 'sofa_offer',
        name: 'Red sofa',
        priceInCredits: 10,
        priceInActivityPoints: 0,
        priceInSilver: 0,
        activityPointType: 0,
        isRentOffer: false,
        clubLevel: 0,
        bundlePurchaseAllowed: false,
        products,
        product: products[0],
        isSoldOut: false,
        ...overrides,
    };
};

const page = (pageId: number, offers: CatalogOffer[] = []): CatalogPage => ({
    pageId,
    layoutCode: 'default_3x3',
    imageDatas: [],
    textDatas: [],
    offers,
    acceptSeasonCurrencyAsCredits: false,
});

/** Puts an offer on screen the way the wire would: a page load, then a click. */
const selectOffer = (selected: CatalogOffer) => {
    catalog.setTree(tree());
    catalog.setPage(page(3, [selected]), -1);
    catalog.selectOffer(selected);
};

afterEach(() => {
    connectionScope.reset();
});

describe('catalog navigation', () => {
    it('opens the first tab on the first page listed under it', () => {
        catalog.setTree(tree());

        expect(catalog.activeTab?.pageName).toBe('shop');
        // 'hidden' is first in the packet and is skipped
        expect(catalog.activeNode?.pageName).toBe('sofas');
    });

    it('expands the whole trail down to the selected page', () => {
        const built = tree();

        catalog.setTree(built);
        catalog.activate(built.byPageName.get('rare')!);

        expect(catalog.activePath.map(node => node.pageName)).toEqual([
            'shop',
            'sofas',
            'rare',
        ]);
        expect(catalog.isOpen(built.byPageName.get('sofas')!)).toBe(true);
        expect(catalog.isActive(built.byPageName.get('rare')!)).toBe(true);
    });

    it('folds a branch that is clicked while already open and active', () => {
        const built = tree();
        const sofas = built.byPageName.get('sofas')!;

        catalog.setTree(built);

        expect(catalog.isOpen(sofas)).toBe(true);

        catalog.activate(sofas);

        expect(catalog.isOpen(sofas)).toBe(false);
        expect(catalog.isActive(sofas)).toBe(true);
    });

    it('folds the branch left behind when the trail moves to another tab', () => {
        const built = tree();

        catalog.setTree(built);
        catalog.activate(built.byPageName.get('pets')!);

        expect(catalog.activeTab?.pageName).toBe('pets');
        expect(catalog.isOpen(built.byPageName.get('sofas')!)).toBe(false);
    });

    it('drops the selected offer when the page changes', () => {
        const built = tree();
        const selected = offer();

        catalog.setTree(built);
        catalog.setPage(page(3, [selected]), -1);
        catalog.selectOffer(selected);
        catalog.activate(built.byPageName.get('pets')!);

        expect(catalog.activeOffer).toBeUndefined();
    });
});

describe('catalog page arrival', () => {
    it('ignores a page nobody asked for — a fast click leaves answers in flight', () => {
        catalog.setTree(tree());
        catalog.setPage(page(99), -1);

        expect(catalog.activePage).toBeUndefined();
        expect(catalog.isBusy).toBe(true);
    });

    it('opens the offer the server names with the page', () => {
        const deepLinked = offer({ offerId: 701 });

        catalog.setTree(tree());
        catalog.setPage(page(3, [offer(), deepLinked]), 701);

        expect(catalog.activeOffer?.offerId).toBe(701);
        expect(catalog.isBusy).toBe(false);
    });

    it('clears the search box with the page it filtered', () => {
        catalog.setTree(tree());
        catalog.setSearchText('rug');
        catalog.setPage(page(3, [offer()]), -1);

        expect(catalog.searchText).toBe('');
    });
});

describe('catalog purchase', () => {
    it('refuses an offer above the player club level before asking the server', () => {
        wallet.setCredits(1000);
        selectOffer(offer({ clubLevel: 2 }));

        catalog.openPurchase();

        expect(catalog.confirmation).toBeUndefined();
        expect(catalog.alert).toEqual({ kind: 'clubRequired' });
    });

    it('submits purchases with empty displayed purses for the server to authorize', () => {
        wallet.setCredits(0);
        selectOffer(
            offer({ priceInCredits: 10, priceInActivityPoints: 20, priceInSilver: 5 }),
        );

        catalog.openPurchase();

        expect(catalog.confirmation).toBeDefined();
        expect(catalog.alert).toBeUndefined();
        catalog.confirmPurchase();
        expect(catalog.isPurchasePending).toBe(true);
        catalog.purchaseSucceeded(700);
        expect(catalog.confirmation).toBeUndefined();
        expect(wallet.credits).toBe(0);
    });

    it('preserves bundle quantity and displays an affordability refusal from the server', () => {
        wallet.setCredits(15);
        selectOffer(offer({ priceInCredits: 10, bundlePurchaseAllowed: true }));

        catalog.setQuantity(2);
        catalog.openPurchase();

        expect(catalog.confirmation?.quantity).toBe(2);
        expect(catalog.alert).toBeUndefined();
        catalog.confirmPurchase();
        catalog.purchaseFailed({ kind: 'notEnough', currency: { kind: 'credits' } });
        expect(catalog.isPurchasePending).toBe(false);
        expect(catalog.alert).toEqual({
            kind: 'notEnough',
            currency: { kind: 'credits' },
        });
    });

    it('ignores a quantity on an offer the server does not let you bundle', () => {
        selectOffer(offer());

        catalog.setQuantity(5);

        expect(catalog.quantity).toBe(1);
    });

    it('sends a wall variant along with the purchase and a floor one nothing', () => {
        wallet.setCredits(1000);
        selectOffer(
            offer({
                products: [
                    product({
                        productType: FurnitureTypeEnum.Wall,
                        extraParam: '110',
                    }),
                ],
            }),
        );

        catalog.openPurchase();

        expect(catalog.confirmation?.extraParam).toBe('110');
    });

    it('freezes the offer at confirmation time, so a later click cannot switch it', () => {
        const first = offer({ offerId: 700 });
        const second = offer({ offerId: 701 });

        wallet.setCredits(1000);
        catalog.setTree(tree());
        catalog.setPage(page(3, [first, second]), -1);
        catalog.selectOffer(first);
        catalog.openPurchase();
        catalog.selectOffer(second);

        expect(catalog.confirmation?.offer.offerId).toBe(700);
    });

    it('holds the dialog open while the purchase is in flight', () => {
        wallet.setCredits(1000);
        selectOffer(offer());

        catalog.openPurchase();
        catalog.confirmPurchase();

        expect(catalog.isPurchasePending).toBe(true);

        catalog.closePurchase();

        expect(catalog.confirmation).toBeDefined();
    });

    it('closes on the answer for the offer it asked about, and only that one', () => {
        wallet.setCredits(1000);
        selectOffer(offer());

        catalog.openPurchase();
        catalog.confirmPurchase();
        catalog.purchaseSucceeded(999);

        expect(catalog.isPurchasePending).toBe(true);

        catalog.purchaseSucceeded(700);

        expect(catalog.isPurchasePending).toBe(false);
        expect(catalog.confirmation).toBeUndefined();
    });

    it('ignores a purchase answer when no purchase is in flight', () => {
        selectOffer(offer());

        catalog.purchaseFailed({ kind: 'purchaseError', errorCode: 4 });

        expect(catalog.alert).toBeUndefined();
    });

    it('will not start a purchase for a safety-locked account', () => {
        wallet.setCredits(1000);
        selectOffer(offer());
        user.setAccountSafetyLocked(true);

        catalog.openPurchase();

        expect(catalog.confirmation).toBeUndefined();
        expect(catalog.alert).toBeUndefined();
    });
});

describe('catalog lifetime', () => {
    it('drops everything on a new connection so the index is re-fetched', () => {
        catalog.setTree(tree());
        catalog.setPage(page(3, [offer()]), -1);

        connectionScope.reset();

        expect(catalog.tree).toBeUndefined();
        expect(catalog.activePath).toEqual([]);
        expect(catalog.activePage).toBeUndefined();
        expect(catalog.quantity).toBe(1);
    });
});
