import type { ICatalogNode } from '@nitrodevco/nitro-api';
import { FurnitureSpecialType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { observeCatalogContent } from './catalogHandlersHarness.svelte';

import { socket } from '#base/runtime/net/socket.svelte';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { catalogNavigation } from '#base/features/catalog/catalogNavigation.state.svelte';
import { wallet } from '#base/features/user/wallet.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';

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
    vi.restoreAllMocks();
});

describe('catalog navigation', () => {
    it('retains a named destination until the lazy catalog index arrives', () => {
        catalogNavigation.open('sofas');
        expect(catalog.navigateToRequestedPage()).toBe(false);
        expect(catalogNavigation.request).toEqual({
            kind: 'pageName',
            pageName: 'sofas',
        });
        catalog.setTree(tree());
        expect(catalog.activeNode?.pageName).toBe('sofas');
        expect(catalogNavigation.request).toBeUndefined();
    });

    it('consumes subsequent destinations once and falls back for an unknown page', () => {
        catalog.setTree(tree());
        catalogNavigation.open('pets');
        expect(catalog.navigateToRequestedPage()).toBe(true);
        expect(catalog.activeTab?.pageName).toBe('pets');
        expect(catalog.navigateToRequestedPage()).toBe(false);
        catalogNavigation.open('missing-effects-page');
        expect(catalog.navigateToRequestedPage()).toBe(true);
        expect(catalog.activeTab?.pageName).toBe('shop');
    });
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
        const retainedPage = catalog.activePage;
        catalog.activate(built.byPageName.get('pets')!);

        expect(catalog.activeOffer).toBeUndefined();
        expect(catalog.activePage).toBe(retainedPage);
        expect(catalog.isBusy).toBe(true);
        catalog.selectOffer(selected);
        catalog.openPurchase();
        expect(catalog.activeOffer).toBeUndefined();
        expect(catalog.confirmation).toBeUndefined();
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
        catalog.search({ scope: 'page', text: 'rug' });
        catalog.setPage(page(3, [offer()]), -1);

        expect(catalog.pageFilter.text).toBe('');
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

describe('catalog foundation navigation', () => {
    const nested = () =>
        buildCatalogTree(
            wireNode('root', {
                children: [
                    wireNode('section', {
                        pageId: 90,
                        children: [
                            wireNode('empty'),
                            wireNode('hidden', {
                                visible: false,
                                children: [wireNode('secret', { pageId: 8 })],
                            }),
                            wireNode('folder', {
                                children: [
                                    wireNode('inner', {
                                        children: [
                                            wireNode('zero', {
                                                pageId: 0,
                                                offerIds: [800],
                                            }),
                                        ],
                                    }),
                                ],
                            }),
                        ],
                    }),
                    wireNode('empty-section'),
                ],
            }),
        );

    it('descends nested visible folders and treats page zero as real content', () => {
        const send = vi.spyOn(socket, 'send');
        catalog.setTree(nested());
        expect(catalog.activePath.map(node => node.pageName)).toEqual([
            'section',
            'folder',
            'inner',
            'zero',
        ]);
        expect(send.mock.calls.at(-1)?.[0].compose()).toEqual([0, -1, 'NORMAL']);
        catalog.setPage(page(0), -1);
        expect(catalog.activePage?.pageId).toBe(0);
    });

    it('folder clicks retain content while collapsing only the selected trail', () => {
        const built = nested();
        catalog.setTree(built);
        catalog.setPage(page(0), -1);
        const send = vi.spyOn(socket, 'send');
        catalog.activate(built.byPageName.get('folder')!);
        expect(catalog.activeNode?.pageName).toBe('folder');
        expect(catalog.contentNode?.pageName).toBe('zero');
        expect(catalog.openKeys).toEqual(['0']);
        expect(send).not.toHaveBeenCalled();
    });

    it('an empty section cancels the previous request without sending a negative page ID', () => {
        const built = nested();
        catalog.setTree(built);
        const send = vi.spyOn(socket, 'send');
        catalog.selectSection(built.topLevel[1]);
        catalog.setPage(page(0), -1);
        expect(catalog.activePage).toBeUndefined();
        expect(catalog.isBusy).toBe(false);
        expect(send).not.toHaveBeenCalled();
    });

    it('direct links to section content do not redirect into its first child', () => {
        catalog.setTree(nested());
        catalog.openPageByName('section');
        expect(catalog.activeNode?.pageId).toBe(90);
        catalog.setPage(page(90), -1);
        expect(catalog.activePage?.pageId).toBe(90);
        catalog.openPageByOfferId(800);
        expect(catalog.activeNode?.pageId).toBe(0);
        expect(catalog.openKeys).toHaveLength(4);
    });

    it('ignores stale nodes after an index replacement and stale different-page responses', () => {
        const old = nested();
        catalog.setTree(old);
        catalog.setTree(nested());
        catalog.activate(old.topLevel[1]);
        expect(catalog.activeNode?.pageId).toBe(0);
        catalog.openPageById(90);
        catalog.setPage(page(0), -1);
        expect(catalog.activePage).toBeUndefined();
        catalog.setPage(page(90), -1);
        expect(catalog.activePage?.pageId).toBe(90);
        catalog.setPage(page(90, [offer()]), -1);
        expect(catalog.activePage?.offers).toEqual([]);
    });

    it('retains an offer destination through lazy index loading and refresh', () => {
        catalogNavigation.openOffer(800);
        catalog.invalidateIndex();
        catalog.setTree(nested());
        expect(catalog.activeNode?.pageId).toBe(0);
        expect(catalogNavigation.request).toBeUndefined();
    });

    it('closing and reopening retains completed pages and accepts pending replies', () => {
        catalog.setTree(nested());
        windows.hide('catalog');
        catalog.setPage(page(0), -1);
        windows.show('catalog');
        expect(catalog.activePage?.pageId).toBe(0);
    });

    it('does not allow a default purchase action on an unsupported layout', () => {
        catalog.setTree(tree());
        const selected = offer();
        catalog.setPage({ ...page(3, [selected]), layoutCode: 'trophies' }, 700);
        catalog.openPurchase();
        expect(catalog.confirmation).toBeUndefined();
    });

    it('keeps a pending purchase associated with its original page through republish', () => {
        selectOffer(offer());
        catalog.openPurchase();
        expect(catalog.confirmation?.pageId).toBe(3);
        catalog.confirmPurchase();
        catalog.invalidateIndex();
        expect(catalog.isPurchasePending).toBe(true);
        expect(catalog.confirmation?.pageId).toBe(3);
        catalog.purchaseSucceeded(700);
        expect(catalog.isPurchasePending).toBe(false);
    });

    it('keeps index search independent of page arrival and never filters offers with it', () => {
        catalog.setTree(tree());
        catalog.search({ scope: 'catalog', text: 'pets' });
        catalog.setPage(page(3, [offer()]), -1);
        expect(catalog.visibleOffers).toHaveLength(1);
        expect(catalog.searchResults?.kind).toBe('pages');
        expect(catalog.catalogSearch?.text).toBe('pets');
        catalog.openPageByName('pets');
        expect(catalog.catalogSearch).toBeUndefined();
    });
});

it('updates the content header reactively between pending page requests', () => {
    const observed: (number | undefined)[] = [];
    const dispose = observeCatalogContent(pageId => observed.push(pageId));
    try {
        catalog.setTree(tree());
        flushSync();
        catalog.openPageById(5);
        flushSync();
        expect(observed).toEqual([3, 5]);
    } finally {
        dispose();
    }
});
