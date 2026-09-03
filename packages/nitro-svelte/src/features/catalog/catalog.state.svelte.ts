import { CatalogTypeEnum, FurnitureTypeEnum } from '@nitrodevco/nitro-api';
import {
    GetCatalogIndexComposer,
    GetCatalogPageComposer,
    PurchaseFromCatalogComposer,
} from '@nitrodevco/nitro-packets';

import { socket } from '#base/core/net/socket.svelte';
import { user } from '#base/core/user/user.state.svelte';
import { connectionScope } from '#base/lib/Scope';

import type { CatalogAlert } from './catalogAlert';
import type { CatalogNode, CatalogTree } from './catalogNode';
import { catalogNodePath, firstVisibleChild } from './catalogNode';
import type { CatalogOffer, CatalogPage } from './catalogOffer';
import { filterCatalogOffers } from './catalogOffer';
import { catalogCurrencyBalance, catalogOfferPrices } from './catalogPrice';

/*
 * The only catalog this client opens. The wire carries a second one (BUILDERS_CLUB) that
 * has no window here; the index and page guards compare against this so a stray page for
 * it can never overwrite what is on screen.
 */
export const CATALOG_TYPE = CatalogTypeEnum.Normal;

/** `spinner.max` — the flash bundle spinner refuses to go past three digits. */
export const CATALOG_MAX_PURCHASE_QUANTITY = 100;

/** What the confirmation dialog is holding open, frozen at the moment Buy was pressed. */
export type CatalogPurchase = {
    readonly offer: CatalogOffer;
    readonly quantity: number;
    /** the wall variant being bought (a colour, a theme); floor items send '' */
    readonly extraParam: string;
};

/*
 * Catalog domain state: the index tree, the page on screen, and the purchase in flight.
 * The singleton persists across window open/close — reopening the shop returns to the
 * page you left, with no refetch — and is connection-scoped, so a new server session
 * re-runs the index request from scratch.
 */
export class CatalogState {
    tree: CatalogTree | undefined = $state.raw(undefined);
    /** the trail from the open tab down to the selected page; [0] IS the selected tab */
    activePath: readonly CatalogNode[] = $state.raw([]);
    /** which branches the sidebar has expanded, by node key */
    openKeys: readonly string[] = $state.raw([]);

    /** a page request is out and the grid is showing the previous page */
    isBusy = $state(false);
    activePage: CatalogPage | undefined = $state.raw(undefined);
    activeOffer: CatalogOffer | undefined = $state.raw(undefined);

    searchText = $state('');

    quantity = $state(1);
    confirmation: CatalogPurchase | undefined = $state.raw(undefined);
    /** the purchase composer is out and the confirmation is waiting for the answer */
    isPurchasePending = $state(false);
    alert: CatalogAlert | undefined = $state.raw(undefined);

    readonly visibleOffers: readonly CatalogOffer[] = $derived(
        filterCatalogOffers(this.activePage?.offers ?? [], this.searchText),
    );

    /*
     * The page a request was sent for. Not the same as activePage.pageId: it moves when
     * the composer goes out, and the incoming page is dropped unless it matches — the
     * server answers every request, including the ones a fast click already replaced.
     */
    private requestedPageId = -1;
    /*
     * The index is one request per connection. Cleared by reset(), which IS the
     * connection boundary, and by a republish — the only two events that invalidate it.
     */
    private hasRequestedIndex = false;

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    // ---- lookups views read ----

    isOpen(node: CatalogNode): boolean {
        return this.openKeys.includes(node.key);
    }

    isActive(node: CatalogNode): boolean {
        return this.activePath.some(entry => entry.key === node.key);
    }

    /** The tab whose pages the sidebar is listing. */
    get activeTab(): CatalogNode | undefined {
        return this.activePath[0];
    }

    /** The page the header names — the deepest node on the trail, not the tab. */
    get activeNode(): CatalogNode | undefined {
        return this.activePath[this.activePath.length - 1];
    }

    // ---- actions: browsing ----

    /** `CatalogComponent`'s first-open request. Idempotent: the index never changes. */
    requestIndex(): void {
        if (this.hasRequestedIndex) return;

        this.hasRequestedIndex = true;

        socket.send(new GetCatalogIndexComposer({ catalogType: CATALOG_TYPE }));
    }

    /*
     * `activateNode`. Clicking a tab drops into its first listed page rather than showing
     * an empty pane, and clicking the node that is already open and active folds it —
     * the same second-click-collapses the flash tree has.
     */
    activate(node: CatalogNode, offerId = -1): void {
        const tree = this.tree;

        if (!tree) return;

        const target = node.depth === 0 ? (firstVisibleChild(node) ?? node) : node;
        const path = catalogNodePath(tree, target);
        const collapse = this.isActive(target) && this.isOpen(target);
        // only the new trail stays expanded; a branch off it folds away with the move
        const openKeys = path.map(entry => entry.key);

        this.activePath = path;
        this.openKeys = collapse
            ? openKeys.filter(key => key !== target.key)
            : openKeys;
        this.activeOffer = undefined;

        if (target.pageId > -1) this.loadPage(target.pageId, offerId);
    }

    selectOffer(offer: CatalogOffer): void {
        this.activeOffer = offer;
        this.quantity = 1;
        this.alert = undefined;
    }

    setSearchText(searchText: string): void {
        this.searchText = searchText;
    }

    // ---- actions: purchasing ----

    setQuantity(quantity: number): void {
        if (!this.activeOffer?.bundlePurchaseAllowed) return;

        this.quantity = Math.min(Math.max(1, quantity), CATALOG_MAX_PURCHASE_QUANTITY);
    }

    /*
     * The refusals the client can answer on its own. The server checks all of them
     * again — this only spares the player a round trip and a dialog that opens to fail.
     */
    openPurchase(): void {
        const offer = this.activeOffer;

        if (!offer || this.isPurchasePending || user.info.accountSafetyLocked) return;

        this.alert = undefined;

        if (user.clubLevel < offer.clubLevel) {
            this.alert = { kind: 'clubRequired' };

            return;
        }

        const shortage = catalogOfferPrices(offer, this.quantity).find(
            price => price.amount > catalogCurrencyBalance(price.currency),
        );

        if (shortage) {
            this.alert = { kind: 'notEnough', currency: shortage.currency };

            return;
        }

        this.confirmation = {
            offer,
            quantity: this.quantity,
            extraParam:
                offer.product.productType === FurnitureTypeEnum.Wall
                    ? offer.product.extraParam
                    : '',
        };
    }

    confirmPurchase(): void {
        const confirmation = this.confirmation;
        const pageId = this.activePage?.pageId ?? -1;

        if (!confirmation || this.isPurchasePending) return;

        // an offer with no page behind it cannot be bought; the server needs both ids
        if (pageId < 0) {
            this.confirmation = undefined;
            this.alert = { kind: 'purchaseError', errorCode: 0 };

            return;
        }

        this.isPurchasePending = true;

        socket.send(
            new PurchaseFromCatalogComposer({
                pageId,
                offerId: confirmation.offer.offerId,
                extraParam: confirmation.extraParam,
                quantity: confirmation.quantity,
            }),
        );
    }

    /** The dialog stays put while the purchase is in flight; only the server closes it. */
    closePurchase(): void {
        if (this.isPurchasePending) return;

        this.confirmation = undefined;
    }

    dismissAlert(): void {
        this.alert = undefined;
    }

    // ---- setters (the handlers' surface) ----

    /*
     * A fresh index replaces everything under it, so the trail and the page go with it.
     * Nothing is selected yet at this point, which is why the first tab is opened here
     * rather than from an effect watching for it.
     */
    setTree(tree: CatalogTree): void {
        this.tree = tree;
        this.activePath = [];
        this.openKeys = [];
        this.activePage = undefined;
        this.activeOffer = undefined;

        const firstTab = tree.topLevel.find(node => node.visible);

        if (firstTab) this.activate(firstTab);
    }

    setPage(page: CatalogPage, offerId: number): void {
        if (page.pageId !== this.requestedPageId) return;

        this.activePage = page;
        this.isBusy = false;
        this.searchText = '';
        this.quantity = 1;
        // the server may name an offer to open with — a deep link into a bundle
        this.activeOffer =
            offerId > -1
                ? page.offers.find(offer => offer.offerId === offerId)
                : undefined;
    }

    /** `ProductOfferEventMessage` — one offer pushed on its own, outside a page load. */
    setProductOffer(offer: CatalogOffer): void {
        this.activeOffer = offer;
        this.quantity = 1;
    }

    purchaseSucceeded(offerId: number): void {
        if (!this.isPurchasePending || this.confirmation?.offer.offerId !== offerId)
            return;

        this.isPurchasePending = false;
        this.confirmation = undefined;
    }

    purchaseFailed(alert: CatalogAlert): void {
        if (!this.isPurchasePending) return;

        this.isPurchasePending = false;
        this.confirmation = undefined;
        this.alert = alert;
    }

    /*
     * `CatalogPublishedMessage`: staff republished the shop and every page id we hold is
     * potentially stale. Dropping the tree re-arms the index request, so an open window
     * reloads itself instead of being closed out from under the player.
     */
    reset(): void {
        this.hasRequestedIndex = false;
        this.requestedPageId = -1;
        this.tree = undefined;
        this.activePath = [];
        this.openKeys = [];
        this.isBusy = false;
        this.activePage = undefined;
        this.activeOffer = undefined;
        this.searchText = '';
        this.quantity = 1;
        this.confirmation = undefined;
        this.isPurchasePending = false;
        this.alert = undefined;
    }

    private loadPage(pageId: number, offerId: number): void {
        this.isBusy = true;
        this.requestedPageId = pageId;

        socket.send(
            new GetCatalogPageComposer({ pageId, offerId, catalogType: CATALOG_TYPE }),
        );
    }
}

export const catalog = new CatalogState();
