import { SvelteSet } from 'svelte/reactivity';
import {
    FurniturePlacementError,
    InventoryMainFilterEnum,
    InventoryTypeFilterEnum,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import {
    ApplyRoomDecorationComposer,
    RequestFurniInventoryComposer,
    RequestFurniInventoryWhenNotInRoomComposer,
} from '@nitrodevco/nitro-packets';

import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { room, trading } from '#base/features/room/api';
import { roomBuild } from '#base/features/room/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { notifyFurniturePlacementDenied } from '#base/features/notifications/api';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { TimerBag } from '#base/lib/TimerBag';
import { inventoryUnseen } from './inventoryUnseen.state.svelte';
import type { inventoryPages } from './layouts/inventoryPages.generated';

// This Habbo build merges rentals into furniture. Its collectibles tab belongs
// to a Web3 trade session; Turbo's revisioned furniture trade has no NFT offers.
export type InventoryTab = Exclude<
    (typeof inventoryPages.tabs)[number]['id'],
    'rentables' | 'collectibles'
>;

import {
    inventoryTypeFilters,
    passesInventoryFilter,
    preserveTypeFilter,
} from './inventoryFilter';
import type { InventoryGroup, InventoryStrip } from './inventoryGroup';
import {
    addItems,
    clearUnseen,
    EMPTY_STRIP,
    insertItems,
    removeItems,
    topItem,
} from './inventoryGroup';
import type { InventoryItem } from './inventoryItem';
import { groupDescription, groupName } from './inventoryLabels';
import type { InventoryCopyTarget, PlacementRun } from './inventoryPlacement';
import {
    buildInsertFor,
    isDecorationItem,
    matchesInventoryCopy,
    nextPlaceableItem,
    placementError,
} from './inventoryPlacement';

/*
 * The furniture strip: what the player owns, what is selected, and the repeated
 * placement run walking down a stack.
 *
 * Connection-scoped — the list is a server session's answer, so a reconnect re-requests
 * it from scratch — with the placement run additionally room-scoped, because a run
 * belongs to the visit it was armed in and its ghost dies with the room.
 *
 * The singleton outlives the window: closing the strip drops its subscriptions (they are
 * registered by handlers, not here) and keeps every item, so reopening is instant. The
 * wire bridge is registered in app/session/registerSession.svelte.ts rather than by the view,
 * because the run continues — and items keep arriving — while the window is hidden.
 */
export class InventoryState {
    selectedTab = $state<InventoryTab>('furni');
    windowPosition = { x: 120, y: 150 };
    windowHeight = $state(342);
    private page = $state(0);
    private readonly requestTimer = new TimerBag();
    requestTimedOut = $state(false);
    /** raw and swapped wholesale: the strip is bulk-replaced, never mutated (rule 7) */
    strip: InventoryStrip = $state.raw(EMPTY_STRIP);

    /** the full list has landed; pushes are dropped until it has (see pushItems) */
    isLoaded = $state(false);

    selectedGroupId = $state(-1);

    mainFilter: InventoryMainFilterEnum = $state(InventoryMainFilterEnum.All);
    typeFilter: InventoryTypeFilterEnum = $state(InventoryTypeFilterEnum.Any);
    searchText = $state('');

    /** the run in flight, if any — read by the placement handler and the preview */
    placementRun: PlacementRun | undefined = $state.raw(undefined);

    /*
     * Which entry of the selected stack the preview points at. Only photos ever move it
     * — every other stack shows identical copies — and it is held per group so picking a
     * different stack starts at its top again (the original's -1 reset).
     */
    private previewSelection: { groupId: number; index: number } = $state.raw({
        groupId: -1,
        index: -1,
    });

    /*
     * The strip has been asked for and nothing has invalidated the answer since. Not
     * reactive: the view's request effect keys on `isLoaded`, and this only stops a
     * second composer racing the first.
     */
    private isRequested = false;

    constructor() {
        connectionScope.onReset(() => this.reset());
        // the ghost dies with the room, so the run that armed it must not outlive it
        roomScope.onReset(() => {
            this.placementRun = undefined;
        });
    }

    // ---- what the views read ----

    readonly visibleGroups: readonly InventoryGroup[] = $derived(this.filterGroups());
    // FurniGridView includes the next empty page at exact multiples of 200.
    readonly pageCount = $derived(Math.floor(this.visibleGroups.length / 200) + 1);
    readonly currentPage = $derived(Math.min(this.page, this.pageCount - 1));
    readonly pageGroups = $derived(
        this.visibleGroups.slice(this.currentPage * 200, (this.currentPage + 1) * 200),
    );

    readonly selectedGroup: InventoryGroup | undefined = $derived(
        this.pageGroups.find(group => group.groupId === this.selectedGroupId) ??
            this.pageGroups[0],
    );

    readonly typeFilters: readonly InventoryTypeFilterEnum[] = $derived(
        inventoryTypeFilters(this.mainFilter),
    );

    /** The item the preview shows: the top of the stack, or the photo being stepped to. */
    readonly previewItem: InventoryItem | undefined = $derived(
        this.resolvePreviewItem(),
    );

    /*
     * `getWallItemType(item.type) == "external_image_wallitem"` — photos are the only
     * stacks whose entries differ from one another, and the only ones worth stepping
     * through one at a time.
     */
    readonly isPhotoGroup: boolean = $derived(
        !!this.selectedGroup?.isWallItem &&
            !!furniData.getWallItem(this.selectedGroup.spriteId)?.isExternalImage,
    );

    /** `GroupItem.peek`, skipping whatever the run in flight already handed over. */
    readonly nextPlaceable: InventoryItem | undefined = $derived.by(() => {
        const group = this.selectedGroup;
        const run = this.placementRun;
        const copyOf = run?.groupId === group?.groupId ? run?.copyOf : undefined;
        return nextPlaceableItem(
            group,
            run,
            copyOf ? item => this.matchesCopy(item, copyOf) : undefined,
        );
    });

    /** Why the place button is disabled, or `None` when it is not. */
    readonly placementError: FurniturePlacementError = $derived(
        this.placementErrorFor(this.nextPlaceable),
    );

    readonly canPlace: boolean = $derived(
        !trading.active && this.placementError === FurniturePlacementError.None,
    );

    // A visitor can press Place. The inventory reports a refused attempt through
    // the same notification type the room sends when it rejects a drop.
    readonly canAttemptPlacement = $derived(
        this.canPlace ||
            (!trading.active &&
                this.placementError === FurniturePlacementError.NoPermission),
    );

    readonly tradeableSelection: readonly InventoryItem[] = $derived(
        (this.selectedGroup?.items ?? []).filter(
            item => item.flatId <= 0 && !item.isRented && trading.canOffer(item),
        ),
    );

    offerSelected(quantity = 1): boolean {
        if (!Number.isSafeInteger(quantity) || quantity < 1) return false;
        const items = this.isPhotoGroup
            ? this.tradeableSelection.filter(
                  item => item.itemId === this.previewItem?.itemId,
              )
            : this.tradeableSelection;
        if (quantity > items.length) return false;
        return trading.offer(items.slice(-quantity));
    }

    // ---- actions: loading ----

    /*
     * `FurniModel.requestInitialization`. The in-room request is a separate header so
     * the server can skip the room-side bookkeeping when the player is outside one.
     * Idempotent until something invalidates the answer.
     */
    requestFurniture(): void {
        if (this.isRequested) return;

        this.isRequested = true;
        this.requestTimedOut = false;
        this.requestTimer.disposeAll();
        this.requestTimer.timeout(() => {
            this.isRequested = false;
            this.requestTimedOut = true;
        }, 15000);

        socket.send(
            room.isInRoom
                ? new RequestFurniInventoryComposer({})
                : new RequestFurniInventoryWhenNotInRoomComposer({}),
        );
    }

    /** The full list: a diff against the grid, so the selection survives a reload. */
    loadStrip(items: readonly InventoryItem[]): void {
        this.requestTimer.disposeAll();
        this.requestTimedOut = false;
        inventoryUnseen.retainFurniture(new SvelteSet(items.map(item => item.itemId)));
        this.strip = insertItems(this.strip, items);
        this.isLoaded = true;

        this.reselect();
    }

    pushItems(items: readonly InventoryItem[]): void {
        /*
         * The original drops these until the full list has landed: a strip built only
         * from pushes would look complete while missing everything the player already
         * owned, and `insertFurniture` would then delete the lot as "not incoming".
         */
        if (!this.isLoaded) return;

        this.strip = addItems(this.strip, items);

        this.reselect();
    }

    dropItems(itemIds: readonly number[]): void {
        for (const id of itemIds) inventoryUnseen.removeFurniture(id);
        this.strip = removeItems(this.strip, itemIds);

        this.reselect();
    }

    /** Marks the strip stale; the view re-requests it the next time it is opened. */
    invalidate(): void {
        this.requestTimer.disposeAll();
        this.requestTimedOut = false;
        this.isLoaded = false;
        this.isRequested = false;
    }

    /*
     * `FurniModel.closingInventoryView`: the markers clear when the strip is put away,
     * so reopening shows what has since been looked at as seen.
     */
    markSeen(): void {
        this.strip = clearUnseen(this.strip);
    }

    // ---- actions: browsing ----

    selectTab(tab: InventoryTab): void {
        if (tab !== this.selectedTab) this.leaveTab();
        this.selectedTab = tab;
    }

    leaveTab(): void {
        if (this.selectedTab === 'furni' && !this.isLoaded) return;
        inventoryUnseen.markSeen(this.selectedTab);
        if (this.selectedTab === 'furni') this.markSeen();
    }

    changePage(page: number): void {
        this.page = Math.max(0, Math.min(page, this.pageCount - 1));
    }

    select(groupId: number): void {
        this.selectedGroupId = groupId;

        /*
         * Picking a different stack ends whatever run was walking down the old one —
         * ghost included. A run normally has the window hidden, but the player can
         * reopen it from the toolbar mid-run, and a chair still trailing the cursor
         * while the strip says a table is selected is a lie about what a drop will do.
         */
        this.endPlacementRun();
    }

    setMainFilter(main: InventoryMainFilterEnum): void {
        this.mainFilter = main;
        // switching placement keeps the type when the new list still offers it
        this.typeFilter = preserveTypeFilter(main, this.typeFilter);
    }

    setTypeFilter(type: InventoryTypeFilterEnum): void {
        this.typeFilter = type;
    }

    setSearchText(text: string): void {
        this.searchText = text;
    }

    /** `showNextPreviewItem`: walks a photo stack, wrapping back to its first entry. */
    showNextItem(): void {
        const group = this.selectedGroup;

        if (!group?.items.length) return;

        const current = this.previewSelection;
        // a stack the selection has not visited yet starts from its top
        const index =
            current.groupId === group.groupId ? current.index : group.items.length - 1;

        this.previewSelection = {
            groupId: group.groupId,
            index: (index + 1) % group.items.length,
        };
    }

    // ---- actions: placement ----

    /*
     * `requestSelectedFurniPlacement`: hands the stack's next copy to the room mover.
     * Surface items apply directly by item id. Furniture placement is sent once the
     * ghost is dropped on a tile, from the build policy's commit path.
     */
    place(): FurniturePlacementError {
        const result = this.placeItem(
            this.selectedGroup,
            this.nextPlaceable,
            this.placementRun?.copyOf,
        );
        if (!trading.active && result === FurniturePlacementError.NoPermission)
            notifyFurniturePlacementDenied();
        return result;
    }

    private ownedItem(itemId: number) {
        for (const group of this.strip.groups) {
            const item = group.items.find(candidate => candidate.itemId === itemId);
            if (item) return item;
        }
    }

    canPlaceOwnedItem(itemId: number): boolean {
        const item = this.ownedItem(itemId);
        return (
            this.isLoaded &&
            !trading.active &&
            !!item &&
            !isDecorationItem(item) &&
            this.placementErrorFor(item) === FurniturePlacementError.None
        );
    }

    placeOwnedItem(itemId: number): boolean {
        if (!this.canPlaceOwnedItem(itemId)) return false;
        // A gift names one instance, even when it joins a stack of identical furniture.
        return (
            this.placeItem(undefined, this.ownedItem(itemId)) ===
            FurniturePlacementError.None
        );
    }

    canPlaceCopy(target: InventoryCopyTarget): boolean {
        return this.findPlaceableCopy(target) !== undefined;
    }

    placeCopy(target: InventoryCopyTarget): boolean {
        const match = this.findPlaceableCopy(target);
        if (
            !match ||
            this.placeItem(match.group, match.item, target) !==
                FurniturePlacementError.None
        )
            return false;

        this.selectedGroupId = match.group.groupId;
        return true;
    }

    private placementErrorFor(
        item: InventoryItem | undefined,
    ): FurniturePlacementError {
        return placementError(item, {
            isInRoom: room.isInRoom,
            hasRoomRights:
                item && isDecorationItem(item) ? room.isOwner : roomBuild.canDecorate,
        });
    }

    private isExternalWallImage(item: InventoryItem): boolean {
        return (
            item.isWallItem && !!furniData.getWallItem(item.spriteId)?.isExternalImage
        );
    }

    private matchesCopy(item: InventoryItem, target: InventoryCopyTarget): boolean {
        return matchesInventoryCopy(item, target, this.isExternalWallImage(item));
    }

    private findPlaceableCopy(
        target: InventoryCopyTarget,
    ): { group: InventoryGroup; item: InventoryItem } | undefined {
        if (
            !this.isLoaded ||
            trading.active ||
            !room.isInRoom ||
            !roomBuild.canDecorate ||
            target.typeId <= 0 ||
            (target.category !== RoomObjectCategoryEnum.Floor &&
                target.category !== RoomObjectCategoryEnum.Wall)
        )
            return undefined;

        for (const group of this.strip.groups) {
            if (
                group.spriteId !== target.typeId ||
                group.isWallItem !== (target.category === RoomObjectCategoryEnum.Wall)
            )
                continue;
            const item = nextPlaceableItem(group, this.placementRun, candidate =>
                this.matchesCopy(candidate, target),
            );
            if (item) return { group, item };
        }
        return undefined;
    }

    private placeItem(
        group: InventoryGroup | undefined,
        item: InventoryItem | undefined,
        copyOf?: InventoryCopyTarget,
    ): FurniturePlacementError {
        if (trading.active) return FurniturePlacementError.NoPermission;
        const error = this.placementErrorFor(item);

        if (!item || error !== FurniturePlacementError.None) return error;

        if (isDecorationItem(item)) {
            socket.send(new ApplyRoomDecorationComposer({ itemId: item.itemId }));
            return FurniturePlacementError.None;
        }

        // no session attached means no room to insert into, whatever the ladder said
        if (
            !roomBuild.beginInsert(buildInsertFor(item, this.isExternalWallImage(item)))
        ) {
            return FurniturePlacementError.NotInRoom;
        }

        if (group) {
            this.placementRun = {
                groupId: group.groupId,
                itemIds:
                    this.placementRun?.groupId === group.groupId
                        ? [...this.placementRun.itemIds, item.itemId]
                        : [item.itemId],
                ...(copyOf ? { copyOf } : {}),
            };
        }

        // `FurniModel.requestClose`: the strip gets out of the way so the ghost
        // following the cursor is actually visible
        windows.hide('inventory');

        return FurniturePlacementError.None;
    }

    /*
     * `onObjectPlaced` -> `attemptPlaceNextFurni`: dropping one copy immediately arms
     * the next off the same stack, so ten chairs place ten times with the strip hidden.
     * The strip comes back when the stack runs dry, or when the drop missed the room.
     */
    continuePlacementRun(objectId: number, placedInRoom: boolean): void {
        const run = this.placementRun;

        if (!run?.itemIds.length) return;

        // only the copy this run just handed over advances it
        if (objectId !== run.itemIds[run.itemIds.length - 1]) return;

        if (!placedInRoom || this.place() !== FurniturePlacementError.None) {
            this.endPlacementRun();
        }
    }

    endPlacementRun(): void {
        if (!this.placementRun) return;

        this.placementRun = undefined;

        // an armed-but-undropped ghost goes with the run
        roomBuild.cancel();

        windows.show('inventory');
    }

    // ---- internals ----

    /*
     * Placement and type come off the dropdowns; the free-text box matches the localized
     * name or description, which is why the search half lives here rather than in
     * inventoryFilter.ts — only this layer knows how a group is named.
     */
    isUnseenGroup(group: InventoryGroup): boolean {
        return (
            group.hasUnseenItems ||
            group.items.some(item => inventoryUnseen.has('furni', item.itemId))
        );
    }

    private filterGroups(): readonly InventoryGroup[] {
        const search = this.searchText.trim().toLowerCase();

        const matching = this.strip.groups.filter(group => {
            const data = group.isWallItem
                ? furniData.getWallItem(group.spriteId)
                : furniData.getFloorItem(group.spriteId);

            if (!passesInventoryFilter(group, data, this.mainFilter, this.typeFilter)) {
                return false;
            }

            if (!search.length) return true;

            return (
                groupName(group).toLowerCase().includes(search) ||
                groupDescription(group).toLowerCase().includes(search)
            );
        });
        const fresh: InventoryGroup[] = [],
            seen: InventoryGroup[] = [];
        for (const group of matching)
            (this.isUnseenGroup(group) ? fresh : seen).push(group);
        return [...fresh, ...seen];
    }

    private resolvePreviewItem(): InventoryItem | undefined {
        const group = this.selectedGroup;

        if (!group?.items.length) return undefined;

        const selection = this.previewSelection;

        if (selection.groupId !== group.groupId) return topItem(group);

        return group.items[selection.index] ?? topItem(group);
    }

    /*
     * `FurniModel.selectFirstItem`: a selection that no longer exists falls back to the
     * head of the strip, so the preview never points at a group that has been emptied.
     */
    private reselect(): void {
        if (this.strip.groups.some(group => group.groupId === this.selectedGroupId))
            return;

        this.selectedGroupId = this.strip.groups[0]?.groupId ?? -1;

        /*
         * The stack the run was walking has gone entirely — traded away, or picked up
         * from another client. Ending the run rather than dropping it puts the strip
         * back and takes the orphaned ghost with it; a run cleared silently here would
         * leave the window hidden with nothing left to bring it back.
         *
         * The run's own last drop never reaches this: `place()` has already found the
         * stack empty and ended the run by the time its removal packet lands.
         */
        this.endPlacementRun();
    }

    private reset(): void {
        this.requestTimer.disposeAll();
        this.requestTimedOut = false;
        this.selectedTab = 'furni';
        this.page = 0;
        this.strip = EMPTY_STRIP;
        this.isLoaded = false;
        this.isRequested = false;
        this.selectedGroupId = -1;
        this.mainFilter = InventoryMainFilterEnum.All;
        this.typeFilter = InventoryTypeFilterEnum.Any;
        this.searchText = '';
        this.placementRun = undefined;
        this.previewSelection = { groupId: -1, index: -1 };
    }
}

export const inventory = new InventoryState();
