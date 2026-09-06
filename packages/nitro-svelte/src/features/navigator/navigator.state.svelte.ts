import type {
    INavigatorQuickLink,
    INavigatorTopLevelContext,
    NavigatorViewModeType,
    RoomDoorModeEnum,
    RoomTradeModeEnum,
} from '@nitrodevco/nitro-api';
import { NavigatorSearchFilterType } from '@nitrodevco/nitro-api';
import {
    AddFavouriteRoomComposer,
    CreateFlatComposer,
    DeleteFavouriteRoomComposer,
    DeleteRoomComposer,
    ForwardToARandomPromotedRoomComposer,
    GetRoomSettingsComposer,
    GetUserFlatCatsComposer,
    NavigatorAddCollapsedCategoryComposer,
    NavigatorAddSavedSearchComposer,
    NavigatorDeleteSavedSearchComposer,
    NavigatorRemoveCollapsedCategoryComposer,
    NavigatorSetSearchCodeViewModeComposer,
    NewNavigatorInitComposer,
    NewNavigatorSearchComposer,
    SaveRoomSettingsComposer,
    ToggleStaffPickComposer,
    UpdateHomeRoomComposer,
} from '@nitrodevco/nitro-packets';

import { socket } from '#base/core/net/socket.svelte';
import { connectionScope } from '#base/lib/Scope';

import type { NavigatorCategory } from './navigatorCategory';
import { joinNavigatorFilter, splitNavigatorFilter } from './navigatorFilter';
import type { NavigatorResultBlock, NavigatorRoom } from './navigatorRoom';
import type { NavigatorRoomSettings } from './navigatorRoomSettings';
import { NAVIGATOR_DEFAULT_SEARCH_CODE } from './navigatorSearchCode';

/** Where the room-info bubble was told to hang, in screen space. */
export type NavigatorAnchor = { x: number; y: number };

/** The creator's form, collected by the view and sent in one go. */
export type NavigatorRoomDraft = {
    name: string;
    description: string;
    modelName: string;
    categoryId: number;
    maxPlayers: number;
    tradeMode: RoomTradeModeEnum;
};

/** The settings form's editable half; `untouched` rides along from the loaded record. */
export type NavigatorRoomSettingsDraft = {
    name: string;
    description: string;
    doorMode: RoomDoorModeEnum;
    password: string;
    categoryId: number;
    maxVisitors: number;
    tags: string[];
    tradeMode: RoomTradeModeEnum;
    allowPets: boolean;
    allowFoodConsume: boolean;
    allowWalkThrough: boolean;
    hideWalls: boolean;
};

/*
 * Navigator domain state: the room lists, what filters them, and the per-player
 * preferences the server keeps for them. Connection-scoped, so a new session starts on a
 * clean slate and re-runs the init handshake.
 *
 * Room ENTRY is deliberately not here — doors and doorbells outlive this window and live
 * in core/room/roomEntry.state.
 */
export class NavigatorState {
    /** tabs across the top, from NavigatorMetadataMessage */
    topLevelContexts: INavigatorTopLevelContext[] = $state.raw([]);
    /** the search code the results on screen belong to — drives the selected tab */
    searchCode = $state(NAVIGATOR_DEFAULT_SEARCH_CODE);

    /** the filter the server echoed back, and the dropdown + box derived from it */
    filteringData = $state('');
    filterType: NavigatorSearchFilterType = $state(NavigatorSearchFilterType.Anything);
    filterText = $state('');

    blocks: NavigatorResultBlock[] = $state.raw([]);
    isSearching = $state(false);
    hasSearched = $state(false);

    savedSearches: INavigatorQuickLink[] = $state.raw([]);
    isLeftPaneHidden = $state(false);

    collapsedCategoryIds: string[] = $state.raw([]);
    /** this session's unsent row/tile overrides, on top of what each block arrived as */
    viewModeBySearchCode: Record<string, NavigatorViewModeType> = $state.raw({});

    /** the room whose info bubble is open, if any */
    infoRoom: NavigatorRoom | undefined = $state.raw(undefined);
    infoAnchor: NavigatorAnchor | undefined = $state.raw(undefined);

    favouriteRoomIds: number[] = $state.raw([]);
    favouriteLimit = $state(0);
    homeRoomId = $state(-1);

    flatCategories: NavigatorCategory[] = $state.raw([]);

    canCreateRoom = $state(true);
    createdRoomLimit = $state(0);
    isCreatorOpen = $state(false);

    /** the form the server handed us; the settings dialog is open while this is set */
    roomSettings: NavigatorRoomSettings | undefined = $state.raw(undefined);
    /** a failed save, kept until the next attempt or close */
    roomSettingsErrorCode: number | undefined = $state(undefined);

    /*
     * The init handshake is one-shot per connection, but the packet that triggers it
     * (UserObjectMessage) arrives again on a figure change. Cleared by reset(), which
     * IS the connection boundary this keys on.
     */
    private hasInitialized = false;

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    // ---- lookups views read ----

    isCollapsed(searchCode: string): boolean {
        return this.collapsedCategoryIds.includes(searchCode);
    }

    /*
     * The server stores a mode per search code and sends it with the block, so the block
     * IS the default; the map only holds a switch made this session, before the server
     * has echoed it back.
     */
    viewModeOf(block: NavigatorResultBlock): NavigatorViewModeType {
        return this.viewModeBySearchCode[block.searchCode] ?? block.viewMode;
    }

    isFavourite(roomId: number): boolean {
        return this.favouriteRoomIds.includes(roomId);
    }

    // ---- actions: searching ----

    /** `HabboNewNavigator.onUserObject` — runs once per connection, at login. */
    initialize(): void {
        if (this.hasInitialized) return;

        this.hasInitialized = true;

        socket.send(new NewNavigatorInitComposer({}), new GetUserFlatCatsComposer({}));
    }

    /*
     * Every result list in the navigator comes from one composer: the search code picks
     * the list, the filter narrows it. Tabs, quick links, drill-downs and the text box
     * all funnel through here.
     */
    search(code: string, filter = ''): void {
        if (!code.length) return;

        this.isSearching = true;

        socket.send(
            new NewNavigatorSearchComposer({
                searchCodeOriginal: code,
                filteringData: filter,
            }),
        );
    }

    /** Runs the text box against whichever list is on screen. */
    searchWithFilter(filterType: NavigatorSearchFilterType, filterText: string): void {
        this.filterType = filterType;
        this.filterText = filterText;

        this.search(this.searchCode, joinNavigatorFilter(filterType, filterText.trim()));
    }

    /** Switching tabs drops the filter, matching the flash client. */
    searchTopLevel(code: string): void {
        this.filterType = NavigatorSearchFilterType.Anything;
        this.filterText = '';

        this.search(code);
    }

    refresh(): void {
        this.search(this.searchCode, this.filteringData);
    }

    /** A search the server never answers must not leave the list masked forever. */
    stopSearching(): void {
        this.isSearching = false;
    }

    // ---- actions: block headers ----

    /*
     * `CategoryElementFactory` — collapsing and the row/tile switch are both persisted
     * server side, so the choice survives a relog.
     */
    toggleCollapsed(searchCode: string): void {
        const collapsed = this.collapsedCategoryIds.includes(searchCode);

        this.collapsedCategoryIds = collapsed
            ? this.collapsedCategoryIds.filter(id => id !== searchCode)
            : [...this.collapsedCategoryIds, searchCode];

        socket.send(
            collapsed
                ? new NavigatorRemoveCollapsedCategoryComposer({ categoryName: searchCode })
                : new NavigatorAddCollapsedCategoryComposer({ categoryName: searchCode }),
        );
    }

    changeViewMode(searchCode: string, viewMode: NavigatorViewModeType): void {
        this.viewModeBySearchCode = {
            ...this.viewModeBySearchCode,
            [searchCode]: viewMode,
        };

        socket.send(
            new NavigatorSetSearchCodeViewModeComposer({
                categoryName: searchCode,
                viewMode,
            }),
        );
    }

    // ---- actions: quick links ----

    /** Bookmarks the code plus the filter that produced the list, so reopening reruns it. */
    saveSearch(code: string, filter: string): void {
        if (!code.length) return;

        socket.send(new NavigatorAddSavedSearchComposer({ searchCode: code, filter }));
    }

    deleteSearch(searchId: number): void {
        socket.send(new NavigatorDeleteSavedSearchComposer({ searchId }));
    }

    setLeftPaneHidden(isLeftPaneHidden: boolean): void {
        this.isLeftPaneHidden = isLeftPaneHidden;
    }

    // ---- actions: per-room ----

    toggleFavourite(roomId: number): void {
        socket.send(
            this.isFavourite(roomId)
                ? new DeleteFavouriteRoomComposer({ roomId })
                : new AddFavouriteRoomComposer({ roomId }),
        );
    }

    /** Clicking the home marker on the room that already holds it clears it. */
    toggleHomeRoom(roomId: number): void {
        socket.send(
            new UpdateHomeRoomComposer({ roomId: this.homeRoomId === roomId ? 0 : roomId }),
        );
    }

    toggleStaffPick(roomId: number, isStaffPicked: boolean): void {
        socket.send(new ToggleStaffPickComposer({ roomId, isStaffPicked }));
    }

    goToRandomRoom(category = ''): void {
        socket.send(new ForwardToARandomPromotedRoomComposer({ category }));
    }

    // ---- actions: the info bubble ----

    /** `showRoomInfoBubbleAt` closes an open bubble instead of moving it. */
    toggleInfoRoom(room: NavigatorRoom, anchor: NavigatorAnchor): void {
        if (this.infoRoom) {
            this.closeInfoRoom();

            return;
        }

        this.infoRoom = room;
        this.infoAnchor = anchor;
    }

    /** AS3 hover moves an already open bubble without toggling it closed. */
    previewInfoRoom(room: NavigatorRoom, anchor: NavigatorAnchor): void {
        if (!this.infoRoom) return;

        this.infoRoom = room;
        this.infoAnchor = anchor;
    }

    closeInfoRoom(): void {
        this.infoRoom = undefined;
        this.infoAnchor = undefined;
    }

    // ---- actions: creating and configuring rooms ----

    openCreator(): void {
        this.isCreatorOpen = true;
    }

    closeCreator(): void {
        this.isCreatorOpen = false;
    }

    createRoom(draft: NavigatorRoomDraft): void {
        socket.send(
            new CreateFlatComposer({
                flatName: draft.name,
                flatDescription: draft.description,
                flatModelName: draft.modelName,
                categoryID: draft.categoryId,
                maxPlayers: draft.maxPlayers,
                tradeSetting: draft.tradeMode,
            }),
        );
    }

    requestRoomSettings(roomId: number): void {
        socket.send(new GetRoomSettingsComposer({ roomId }));
    }

    saveRoomSettings(draft: NavigatorRoomSettingsDraft): void {
        const settings = this.roomSettings;

        if (!settings) return;

        socket.send(
            new SaveRoomSettingsComposer({
                roomId: settings.roomId,
                roomName: draft.name,
                roomDescription: draft.description,
                doorMode: draft.doorMode,
                password: draft.password,
                maxVisitors: draft.maxVisitors,
                categoryId: draft.categoryId,
                tags: draft.tags,
                tradeMode: draft.tradeMode,
                allowPets: draft.allowPets,
                allowFoodConsume: draft.allowFoodConsume,
                allowWalkThrough: draft.allowWalkThrough,
                hideWalls: draft.hideWalls,
                ...settings.untouched,
            }),
        );
    }

    deleteRoom(): void {
        const settings = this.roomSettings;

        if (!settings) return;

        socket.send(new DeleteRoomComposer({ roomId: settings.roomId }));

        this.closeRoomSettings();
    }

    closeRoomSettings(): void {
        this.roomSettings = undefined;
        this.roomSettingsErrorCode = undefined;
    }

    // ---- setters (the handlers' surface) ----

    setTopLevelContexts(topLevelContexts: INavigatorTopLevelContext[]): void {
        this.topLevelContexts = topLevelContexts;
    }

    /*
     * One packet settles the whole result view: the server echoes back the filter that
     * actually ran — including one a quick link carried — so the box and the dropdown
     * follow it rather than the other way round.
     */
    setSearchResult(
        searchCode: string,
        filteringData: string,
        blocks: NavigatorResultBlock[],
    ): void {
        const [filterType, filterText] = splitNavigatorFilter(filteringData);

        // forceClosed blocks arrive folded; everything else keeps the local choice
        const forced = blocks
            .filter(block => block.forceClosed)
            .map(block => block.searchCode)
            .filter(code => !this.collapsedCategoryIds.includes(code));

        this.searchCode = searchCode;
        this.filteringData = filteringData;
        this.filterType = filterType;
        this.filterText = filterText;
        this.blocks = blocks;
        this.collapsedCategoryIds = [...this.collapsedCategoryIds, ...forced];
        this.isSearching = false;
        this.hasSearched = true;
    }

    setSavedSearches(savedSearches: INavigatorQuickLink[]): void {
        this.savedSearches = savedSearches;
    }

    setCollapsedCategoryIds(collapsedCategoryIds: string[]): void {
        this.collapsedCategoryIds = collapsedCategoryIds;
    }

    /*
     * Only the pane state is kept. The packet also carries a default results mode and the
     * flash window's geometry, and neither has a reader here: every block arrives with
     * its own mode, and the window remembers its own position.
     */
    setPreferences(isLeftPaneHidden: boolean): void {
        this.isLeftPaneHidden = isLeftPaneHidden;
    }

    setFavourites(favouriteLimit: number, favouriteRoomIds: number[]): void {
        this.favouriteLimit = favouriteLimit;
        this.favouriteRoomIds = favouriteRoomIds;
    }

    setFavourite(roomId: number, added: boolean): void {
        if (added === this.isFavourite(roomId)) return;

        this.favouriteRoomIds = added
            ? [...this.favouriteRoomIds, roomId]
            : this.favouriteRoomIds.filter(id => id !== roomId);
    }

    setHomeRoomId(homeRoomId: number): void {
        this.homeRoomId = homeRoomId;
    }

    setFlatCategories(flatCategories: NavigatorCategory[]): void {
        this.flatCategories = flatCategories;
    }

    /** A non-zero result code means the account has hit its room limit. */
    setCanCreateRoom(canCreateRoom: boolean, createdRoomLimit: number): void {
        this.canCreateRoom = canCreateRoom;
        this.createdRoomLimit = createdRoomLimit;
    }

    /** Opening a fresh form always drops the previous attempt's error with it. */
    setRoomSettings(roomSettings: NavigatorRoomSettings): void {
        this.roomSettings = roomSettings;
        this.roomSettingsErrorCode = undefined;
    }

    setRoomSettingsError(code: number): void {
        this.roomSettingsErrorCode = code;
    }

    reset(): void {
        this.hasInitialized = false;
        this.topLevelContexts = [];
        this.searchCode = NAVIGATOR_DEFAULT_SEARCH_CODE;
        this.filteringData = '';
        this.filterType = NavigatorSearchFilterType.Anything;
        this.filterText = '';
        this.blocks = [];
        this.isSearching = false;
        this.hasSearched = false;
        this.savedSearches = [];
        this.isLeftPaneHidden = false;
        this.collapsedCategoryIds = [];
        this.viewModeBySearchCode = {};
        this.closeInfoRoom();
        this.favouriteRoomIds = [];
        this.favouriteLimit = 0;
        this.homeRoomId = -1;
        this.flatCategories = [];
        this.canCreateRoom = true;
        this.createdRoomLimit = 0;
        this.isCreatorOpen = false;
        this.closeRoomSettings();
    }
}

export const navigator = new NavigatorState();
