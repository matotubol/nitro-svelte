import { SvelteSet } from 'svelte/reactivity';
import { isGiftWrappingOffered } from './layouts/giftWrapping';
import { createRequestId } from '#base/runtime/session/requestId';
import {
    CatalogPurchaseErrorType,
    CatalogTypeEnum,
    FurnitureTypeEnum,
} from '@nitrodevco/nitro-api';
import {
    GetCatalogIndexComposer,
    GetCatalogPageComposer,
    PurchaseFromCatalogV2Composer,
    type CatalogPurchaseResultMessageType,
    PurchaseCatalogGiftV2Composer,
    OpenCatalogGiftV2Composer,
    GetGiftWrappingConfigurationComposer,
    type GiftWrappingConfigurationEventMessageType,
} from '@nitrodevco/nitro-packets';

import { socket } from '#base/runtime/net/socket.svelte';
import { catalogNavigation } from '#base/features/catalog/catalogNavigation.state.svelte';
import { user } from '#base/features/user/api';
import { ownGuilds, refreshGuilds } from '#base/features/groups/api';
import { connectionScope } from '#base/runtime/session/scopes';
import { TimerBag } from '#base/lib/TimerBag';

import {
    type CatalogAlert,
    catalogAlertMessage,
    isCreditShortfall,
} from './catalogAlert';
import { showNotification } from '#base/features/notifications/api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import {
    type PendingCatalogCommand,
    type GiftCardDraft,
    forgetPurchase,
    purchaseScope,
    readPurchase,
    savePurchase,
} from './catalogPendingPurchase';
import type { CatalogNode, CatalogTree } from './catalogNode';
import { catalogNodePath, catalogSectionPage } from './catalogNode';
import type { CatalogOffer, CatalogPage } from './catalogOffer';
import { resolveCatalogLayout } from './layouts/catalogPageLayouts';
import { canPurchaseCatalogOffer, canWrapCatalogGift } from './layouts/purchasePolicy';
import { offerFamilies } from './layouts/offerVariants';
import {
    filterPageOffers,
    searchCatalogIndex,
    type CatalogSearchQuery,
} from './catalogSearch';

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
    readonly kind: 'purchase' | 'gift';
    readonly recipient?: string;
    readonly pageId: number;
    readonly offer: CatalogOffer;
    readonly quantity: number;
    /** The selected group or material is frozen when the confirmation opens. */
    readonly extraParam: string;
    readonly guildName?: string;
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

    /** A page request is out; stale content is hidden until its response arrives. */
    isBusy = $state(false);
    pageRevision = $state(0);
    activePage: CatalogPage | undefined = $state.raw(undefined);
    activeOffer: CatalogOffer | undefined = $state.raw(undefined);

    pageFilter: CatalogSearchQuery = $state.raw({ scope: 'page', text: '' });
    catalogSearch: CatalogSearchQuery | undefined = $state.raw(undefined);
    readonly searchResults = $derived(
        this.tree && this.catalogSearch
            ? searchCatalogIndex(this.tree, this.catalogSearch)
            : undefined,
    );

    private selectedGuildId = $state(0);
    readonly guildLayout = $derived(
        this.activePage &&
            resolveCatalogLayout(this.activePage.layoutCode)?.policy === 'guild',
    );
    readonly guildChoices = $derived(
        this.guildLayout
            ? ownGuilds().filter(
                  group =>
                      this.activePage?.layoutCode !== 'guild_forum' ||
                      group.ownerId === user.userId,
              )
            : [],
    );
    readonly selectedGuild = $derived(
        this.guildChoices.find(group => group.groupId === this.selectedGuildId) ??
            this.guildChoices.find(group => group.favourite) ??
            this.guildChoices.at(0),
    );

    selectGuild(id: number) {
        if (this.guildChoices.some(group => group.groupId === id))
            this.selectedGuildId = id;
    }

    wrapping = $state.raw<GiftWrappingConfigurationEventMessageType | null>();
    quantity = $state(1);
    confirmation: CatalogPurchase | undefined = $state.raw(undefined);
    /** the purchase composer is out and the confirmation is waiting for the answer */
    private pending:
        | {
              scope: string;
              command: PendingCatalogCommand;
              confirmation?: CatalogPurchase;
          }
        | undefined = $state.raw(undefined);
    readonly isPurchasePending = $derived(this.pending !== undefined);
    // A resumed command can lock the shop without a confirmation window covering it.
    readonly purchasePendingWithoutDialog = $derived(
        this.isPurchasePending && !this.confirmation,
    );
    private readonly purchased = new SvelteSet<(purchase: CatalogPurchase) => void>();

    onPurchased(listener: (purchase: CatalogPurchase) => void): () => void {
        this.purchased.add(listener);
        return () => this.purchased.delete(listener);
    }

    alert: CatalogAlert | undefined = $state.raw(undefined);

    get dialogAlert(): CatalogAlert | undefined {
        if (this.confirmation?.kind === 'gift' && !isCreditShortfall(this.alert))
            return undefined;
        return this.alert;
    }

    readonly visibleOffers: readonly CatalogOffer[] = $derived(
        filterPageOffers(this.activePage?.offers ?? [], this.pageFilter),
    );

    /*
     * The page a request was sent for. Not the same as activePage.pageId: it moves when
     * the composer goes out, and the incoming page is dropped unless it matches — the
     * server answers every request, including the ones a fast click already replaced.
     */
    private requestedPageId = $state<number | undefined>(undefined);
    /*
     * The index is one request per connection. Cleared by reset(), which IS the
     * connection boundary, and by a republish — the only two events that invalidate it.
     */
    private hasRequestedIndex = false;
    private readonly wrappingTimers = new TimerBag();
    private readonly purchaseTimers = new TimerBag();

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

    /** The deepest active navigation node, which can be a structural folder. */
    get activeNode(): CatalogNode | undefined {
        return this.activePath[this.activePath.length - 1];
    }

    /** Content may stay on screen when a structural folder is expanded. */
    get contentNode(): CatalogNode | undefined {
        const id = this.activePage?.pageId ?? this.requestedPageId;
        return id === undefined ? undefined : this.tree?.byPageId.get(id);
    }

    // ---- actions: browsing ----

    /** One index request per connection or server republish. */
    requestIndex(): void {
        if (this.hasRequestedIndex) return;

        this.hasRequestedIndex = true;

        socket.send(new GetCatalogIndexComposer({ catalogType: CATALOG_TYPE }));
    }

    navigateToRequestedPage(): boolean {
        if (!this.tree || !catalogNavigation.request) return false;
        const request = catalogNavigation.request;
        catalogNavigation.clear();
        switch (request.kind) {
            case 'pageName':
                this.openPageByName(request.pageName);
                break;
            case 'pageId':
                this.openPageById(request.pageId, request.offerId);
                break;
            case 'offerId':
                this.openPageByOfferId(request.offerId);
                break;
            case 'frontPage':
                this.openFrontPage();
                break;
        }
        return true;
    }

    openFrontPage(): void {
        const section = this.tree?.topLevel.find(node => node.visible);
        if (section) this.selectSection(section);
    }

    /** Tabs choose content recursively; sidebar folders only expand/collapse. */
    selectSection(node: CatalogNode): void {
        if (!node.visible || this.tree?.byKey.get(node.key) !== node) return;
        const target = catalogSectionPage(node);
        this.showNode(target ?? node);
        if (!target) this.clearPage();
    }

    activate(node: CatalogNode): void {
        if (node.depth === 0) {
            this.selectSection(node);
            return;
        }
        this.showNode(node, -1, true);
    }

    openPageByName(pageName: string): void {
        const node = this.tree?.byPageName.get(pageName);
        if (!node?.visible) {
            this.openFrontPage();
            return;
        }
        if (node.pageId < 0) this.selectSection(node);
        else this.showNode(node);
    }

    openPageById(pageId: number, offerId = -1): void {
        const node = this.tree?.byPageId.get(pageId);
        if (node) this.showNode(node, offerId);
    }

    openPageByOfferId(offerId: number): void {
        const node = this.tree?.byOfferId
            .get(offerId)
            ?.find(entry => entry.visible && entry.pageId >= 0);
        if (node) this.showNode(node, offerId);
    }

    private showNode(node: CatalogNode, offerId = -1, toggle = false): void {
        const tree = this.tree;
        if (!tree || tree.byKey.get(node.key) !== node) return;
        const path = catalogNodePath(tree, node);
        const collapse = toggle && this.isActive(node) && this.isOpen(node);
        this.activePath = path;
        this.openKeys = path
            .filter(entry => !collapse || entry.key !== node.key)
            .map(entry => entry.key);
        this.catalogSearch = undefined;
        if (node.pageId >= 0) this.loadPage(node.pageId, offerId);
    }

    selectOffer(offer: CatalogOffer): void {
        if (
            this.isBusy ||
            !this.activePage?.offers.includes(offer) ||
            !resolveCatalogLayout(this.activePage.layoutCode)
        )
            return;
        this.activeOffer = offer;
        this.quantity = 1;
        this.alert = undefined;
    }

    search(query: CatalogSearchQuery): void {
        if (query.scope === 'page') {
            this.pageFilter = query;
            this.catalogSearch = undefined;
        } else
            this.catalogSearch = query.text.trim() || query.filters ? query : undefined;
    }

    // ---- actions: purchasing ----

    setQuantity(quantity: number): void {
        if (!this.activeOffer?.bundlePurchaseAllowed) return;

        this.quantity = Math.min(Math.max(1, quantity), CATALOG_MAX_PURCHASE_QUANTITY);
    }

    /*
     * Open confirmation after the local account guards. Affordability belongs to
     * the server: displayed balances can lag and payment permissions can waive costs.
     */
    openPurchase(
        offer = this.activeOffer,
        kind: CatalogPurchase['kind'] = 'purchase',
    ): void {
        if (
            !offer ||
            !this.activePage ||
            this.isBusy ||
            this.isPurchasePending ||
            user.info.accountSafetyLocked ||
            !canPurchaseCatalogOffer(this.activePage.layoutCode, offer) ||
            (this.guildLayout &&
                (!this.selectedGuild ||
                    (kind === 'gift' &&
                        this.activePage.layoutCode === 'guild_forum'))) ||
            !this.activePage.offers.includes(offer)
        )
            return;

        const quantity =
            this.activePage.layoutCode !== 'guild_forum' &&
            offer === this.activeOffer &&
            offer.bundlePurchaseAllowed
                ? this.quantity
                : 1;
        if (kind === 'gift' && !canWrapCatalogGift(offer, quantity)) return;
        this.alert = undefined;

        if (user.clubLevel < offer.clubLevel) {
            this.alert = { kind: 'clubRequired' };

            return;
        }

        this.confirmation = {
            kind,
            ...(kind === 'gift' && {
                recipient: catalogNavigation.takeReturnRecipient(),
            }),
            pageId: this.activePage.pageId,
            ...(this.guildLayout &&
                this.selectedGuild && { guildName: this.selectedGuild.groupName }),
            offer,
            quantity,
            extraParam:
                this.guildLayout && this.selectedGuild
                    ? String(this.selectedGuild.groupId)
                    : offer.product.productType === FurnitureTypeEnum.Wall
                      ? offer.product.extraParam
                      : '',
        };
        if (kind === 'gift') this.requestWrapping();
    }

    requestWrapping(): void {
        const draft = this.confirmation;
        if (draft?.kind !== 'gift' || this.isPurchasePending) return;
        this.wrappingTimers.disposeAll();
        this.wrapping = undefined;
        this.wrappingTimers.timeout(() => {
            if (this.confirmation === draft && this.wrapping === undefined)
                this.wrapping = null;
        }, 10_000);
        socket.send(new GetGiftWrappingConfigurationComposer({}));
    }

    applyWrapping(config: GiftWrappingConfigurationEventMessageType): void {
        if (this.confirmation?.kind !== 'gift') return;
        this.wrappingTimers.disposeAll();
        this.wrapping = config;
    }

    confirmPurchase(card?: GiftCardDraft): void {
        const confirmation = this.confirmation;
        const pageId = confirmation?.pageId ?? -1;

        if (
            !confirmation ||
            this.isPurchasePending ||
            (confirmation.kind === 'gift') !== !!card
        )
            return;
        if (
            card &&
            (!isGiftWrappingOffered(this.wrapping, card) ||
                !card.recipient.trim() ||
                card.recipient.length > 32 ||
                card.message.length > 140)
        )
            return;

        // A confirmation must originate from a loaded catalog page.
        if (pageId < 0) {
            this.confirmation = undefined;
            this.alert = { kind: 'purchaseError', errorCode: 0 };

            return;
        }

        this.alert = undefined;
        const purchase = {
            requestId: createRequestId(),
            offerId: confirmation.offer.offerId,
            extraParam: confirmation.extraParam,
        };
        this.submit(
            card
                ? { ...purchase, kind: 'gift', ...card }
                : { ...purchase, quantity: confirmation.quantity },
        );
    }

    private submit(command: PendingCatalogCommand): void {
        const server = socket.serverUrl;
        if (!socket.isAuthenticated || !server || user.userId <= 0) return;
        const scope = purchaseScope(server, user.userId);
        const outstanding = readPurchase(scope);
        if (outstanding) {
            this.sendPending(scope, outstanding);
            return;
        }

        savePurchase(scope, command);
        this.sendPending(scope, command, this.confirmation);
    }

    /** The dialog stays put while the purchase is in flight; only the server closes it. */
    closePurchase(): void {
        if (this.isPurchasePending) return;

        this.wrappingTimers.disposeAll();
        if (this.confirmation?.kind === 'gift') this.alert = undefined;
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
        this.clearPage();
        this.pageFilter = { scope: 'page', text: '' };
        this.catalogSearch = undefined;
        if (!this.navigateToRequestedPage()) this.openFrontPage();
    }

    setPage(page: CatalogPage, offerId: number): void {
        if (page.pageId !== this.requestedPageId) return;

        this.pageRevision++;
        this.activePage = page;
        this.requestedPageId = undefined;
        this.isBusy = false;
        this.pageFilter = { scope: 'page', text: '' };
        this.quantity = 1;
        // the server may name an offer to open with — a deep link into a bundle
        const template = resolveCatalogLayout(page.layoutCode)?.template;
        this.selectedGuildId = 0;
        if (resolveCatalogLayout(page.layoutCode)?.policy === 'guild') refreshGuilds();
        const requested = page.offers.find(offer => offer.offerId === offerId);
        if (requested) this.activeOffer = requested;
        else if (page.layoutCode === 'bots')
            this.activeOffer = page.offers.find(
                offer => offer.product.productType === FurnitureTypeEnum.Robot,
            );
        else if (template === 'trophies')
            this.activeOffer = offerFamilies(page.offers, 'trophies')[0]?.first;
        else if (
            template === 'badge_display' ||
            template === 'single_bundle' ||
            template === 'guild_forum' ||
            template === 'pets'
        )
            this.activeOffer = page.offers[0];
        else this.activeOffer = undefined;
    }

    /** `ProductOfferEventMessage` — one offer pushed on its own, outside a page load. */
    setProductOffer(offer: CatalogOffer): void {
        // Unsolicited/search offer replies must not replace another page's selection.
        if (
            this.isBusy ||
            !this.activePage ||
            this.activeOffer?.offerId !== offer.offerId
        )
            return;
        this.activePage = {
            ...this.activePage,
            offers: this.activePage.offers.map(entry =>
                entry.offerId === offer.offerId ? offer : entry,
            ),
        };
        this.activeOffer = offer;
        this.quantity = 1;
    }

    resumePurchase(playerId: number): void {
        const server = socket.serverUrl;
        if (!server || playerId <= 0 || this.pending) return;
        const scope = purchaseScope(server, playerId);
        const command = readPurchase(scope);
        if (command) this.sendPending(scope, command);
    }

    private sendPending(
        scope: string,
        command: PendingCatalogCommand,
        confirmation?: CatalogPurchase,
    ): void {
        this.pending = { scope, command, confirmation };
        const epoch = socket.epoch;
        const attempt = (delay: number): void => {
            if (command.kind === 'gift')
                socket.send(new PurchaseCatalogGiftV2Composer(command));
            else if (command.kind === 'openGift')
                socket.send(new OpenCatalogGiftV2Composer(command));
            else socket.send(new PurchaseFromCatalogV2Composer(command));
            this.purchaseTimers.timeout(() => {
                if (
                    this.pending?.command.requestId !== command.requestId ||
                    socket.epoch !== epoch ||
                    socket.phase !== 'ready'
                )
                    return;
                attempt(Math.min(delay * 2, 60_000));
            }, delay);
        };
        attempt(10_000);
    }

    settlePurchase(result: CatalogPurchaseResultMessageType): void {
        if (!this.pending || this.pending.command.requestId !== result.requestId)
            return;

        this.purchaseTimers.disposeAll();
        const command = this.pending.command;
        const kind = command.kind;
        const confirmation = this.pending.confirmation;
        forgetPurchase(this.pending.scope);
        this.pending = undefined;
        if (kind === 'openGift') {
            showNotification({
                message:
                    result.error === CatalogPurchaseErrorType.None
                        ? i18n.t('widget.furni.present.instructions')
                        : catalogAlertMessage({
                              kind: 'purchaseError',
                              errorCode: result.error,
                          }),
            });
            return;
        }
        if (kind !== 'gift' || result.error === CatalogPurchaseErrorType.None)
            this.confirmation = undefined;
        if (kind === 'gift' && result.error === CatalogPurchaseErrorType.None)
            showNotification({
                message: i18n.t('shop.purchase.ok.description'),
            });
        switch (result.error) {
            case CatalogPurchaseErrorType.None:
                if (
                    kind !== 'gift' &&
                    confirmation?.guildName &&
                    confirmation.offer.product.furnitureData?.className ===
                        'guild_forum'
                )
                    refreshGuilds(Number(command.extraParam));
                else if (!confirmation && this.guildLayout) refreshGuilds();
                this.alert = undefined;
                if (confirmation?.kind === 'purchase' && kind !== 'gift')
                    for (const listener of this.purchased) listener(confirmation);
                break;
            case CatalogPurchaseErrorType.NotEnoughCredits:
                this.alert = { kind: 'notEnough', currency: { kind: 'credits' } };
                break;
            case CatalogPurchaseErrorType.NotEnoughActivityPoints:
                this.alert = {
                    kind: 'notEnough',
                    currency: {
                        kind: 'activityPoints',
                        activityPointType: result.activityPointType,
                    },
                };
                break;
            case CatalogPurchaseErrorType.RequiresHabboClub:
                this.alert = { kind: 'clubRequired' };
                break;
            default:
                this.alert =
                    result.error < 100
                        ? { kind: 'purchaseError', errorCode: result.error }
                        : { kind: 'purchaseNotAllowed', errorType: result.error };
        }
    }

    /*
     * `CatalogPublishedMessage`: staff republished the shop and every page id we hold is
     * potentially stale. Dropping the tree re-arms the index request, so an open window
     * reloads itself instead of being closed out from under the player.
     */
    invalidateIndex(): void {
        this.reset(true);
    }

    reset(preservePurchase = false): void {
        if (!preservePurchase) {
            this.purchaseTimers.disposeAll();
            this.confirmation = undefined;
            this.pending = undefined;
        } else if (!this.pending) this.confirmation = undefined;
        this.wrappingTimers.disposeAll();
        this.wrapping = undefined;
        this.hasRequestedIndex = false;
        this.requestedPageId = undefined;
        this.tree = undefined;
        this.activePath = [];
        this.openKeys = [];
        this.isBusy = false;
        this.activePage = undefined;
        this.activeOffer = undefined;
        this.pageFilter = { scope: 'page', text: '' };
        this.catalogSearch = undefined;
        this.quantity = 1;
        this.alert = undefined;
    }

    private clearPage(): void {
        this.requestedPageId = undefined;
        this.activePage = undefined;
        this.activeOffer = undefined;
        this.isBusy = false;
        if (!this.isPurchasePending) this.confirmation = undefined;
    }

    private loadPage(pageId: number, offerId: number): void {
        // Retain the mounted layout while the dynamic page data is in flight.
        // isBusy gates every selection/purchase action against the retained page.
        this.activeOffer = undefined;
        if (!this.isPurchasePending) this.confirmation = undefined;
        this.pageFilter = { scope: 'page', text: '' };
        this.isBusy = true;
        this.requestedPageId = pageId;

        socket.send(
            new GetCatalogPageComposer({ pageId, offerId, catalogType: CATALOG_TYPE }),
        );
    }
}

export const catalog = new CatalogState();
