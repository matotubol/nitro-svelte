import {
    NavigatorActionAllowedType,
    NavigatorSearchFilterType,
    NavigatorViewModeType,
    RoomDoorModeEnum,
    RoomTradeModeEnum,
} from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it } from 'vitest';

import { connectionScope } from '#base/runtime/session/scopes';

import { navigator } from '../navigator.state.svelte';
import type { NavigatorResultBlock, NavigatorRoom } from '../navigatorRoom';

const room = (roomId: number): NavigatorRoom => ({
    roomId,
    name: `Room ${roomId}`,
    description: '',
    ownerId: 1,
    ownerName: 'frank',
    showOwner: true,
    doorMode: RoomDoorModeEnum.Open,
    population: 0,
    playersMax: 25,
    tradeMode: RoomTradeModeEnum.Disabled,
    ranking: 0,
    tags: [],
    officialPictureRef: '',
    groupId: -1,
    groupName: '',
    groupBadgeCode: '',
    eventName: '',
    eventDescription: '',
    hasEvent: false,
});

const block = (
    searchCode: string,
    overrides: Partial<NavigatorResultBlock> = {},
): NavigatorResultBlock => ({
    searchCode,
    title: '',
    actionAllowed: NavigatorActionAllowedType.Expanded,
    forceClosed: false,
    viewMode: NavigatorViewModeType.Rows,
    rooms: [room(1)],
    ...overrides,
});

afterEach(() => {
    connectionScope.reset();
});

describe('navigator search results', () => {
    it('derives the filter box from the filter the server actually ran', () => {
        navigator.setSearchResult('hotel_view', 'owner:frank', []);

        expect(navigator.searchCode).toBe('hotel_view');
        expect(navigator.filterType).toBe(NavigatorSearchFilterType.Owner);
        expect(navigator.filterText).toBe('frank');
        expect(navigator.hasSearched).toBe(true);
        expect(navigator.isSearching).toBe(false);
    });

    it('treats an unprefixed filter as a search of everything', () => {
        navigator.setSearchResult('hotel_view', 'pixel art', []);

        expect(navigator.filterType).toBe(NavigatorSearchFilterType.Anything);
        expect(navigator.filterText).toBe('pixel art');
    });

    it('folds forceClosed blocks and leaves every other choice alone', () => {
        navigator.setCollapsedCategoryIds(['mine']);
        navigator.setSearchResult('hotel_view', '', [
            block('popular', { forceClosed: true }),
            block('mine'),
            block('friends'),
        ]);

        expect(navigator.isCollapsed('popular')).toBe(true);
        // a local collapse survives a new result set
        expect(navigator.isCollapsed('mine')).toBe(true);
        expect(navigator.isCollapsed('friends')).toBe(false);
    });

    it('folds a forceClosed block exactly once across repeated searches', () => {
        const forced = block('popular', { forceClosed: true });

        navigator.setSearchResult('hotel_view', '', [forced]);
        navigator.setSearchResult('hotel_view', '', [forced]);

        expect(navigator.collapsedCategoryIds).toEqual(['popular']);
    });

    it('lets this session override the mode the block arrived with', () => {
        const tiles = block('popular', { viewMode: NavigatorViewModeType.Tiles });

        expect(navigator.viewModeOf(tiles)).toBe(NavigatorViewModeType.Tiles);

        navigator.changeViewMode('popular', NavigatorViewModeType.Rows);

        expect(navigator.viewModeOf(tiles)).toBe(NavigatorViewModeType.Rows);
    });

    it('stops waiting when a search is abandoned', () => {
        navigator.search('hotel_view');

        expect(navigator.isSearching).toBe(true);

        navigator.stopSearching();

        expect(navigator.isSearching).toBe(false);
    });

    it('declines a search with no code rather than masking the list forever', () => {
        navigator.search('');

        expect(navigator.isSearching).toBe(false);
    });
});

describe('navigator per-room state', () => {
    it('applies a favourite change once, whichever way it arrives', () => {
        navigator.setFavourites(10, [3]);

        expect(navigator.isFavourite(3)).toBe(true);

        navigator.setFavourite(3, true);

        expect(navigator.favouriteRoomIds).toEqual([3]);

        navigator.setFavourite(3, false);

        expect(navigator.isFavourite(3)).toBe(false);

        navigator.setFavourite(3, false);

        expect(navigator.favouriteRoomIds).toEqual([]);
    });

    it('closes an open info bubble instead of moving it', () => {
        navigator.toggleInfoRoom(room(1), { x: 10, y: 20 });

        expect(navigator.infoRoom?.roomId).toBe(1);

        navigator.toggleInfoRoom(room(2), { x: 30, y: 40 });

        expect(navigator.infoRoom).toBeUndefined();
        expect(navigator.infoAnchor).toBeUndefined();
    });
});

describe('navigator connection scope', () => {
    it('re-runs the login handshake on a fresh connection', () => {
        navigator.initialize();
        navigator.setSearchResult('hotel_view', 'tag:pixel', [block('popular')]);

        connectionScope.reset();

        expect(navigator.blocks).toEqual([]);
        expect(navigator.filterText).toBe('');
        expect(navigator.hasSearched).toBe(false);

        // initialize() is one-shot per connection, so it must be armed again after a reset
        navigator.initialize();
        navigator.setSearchResult('hotel_view', '', [block('popular')]);

        expect(navigator.blocks).toHaveLength(1);
    });
});

describe('room info hover', () => {
    it('only follows hovered rooms after opening, and clicks close the open bubble', () => {
        navigator.previewInfoRoom(room(1), { x: 100, y: 200 });
        expect(navigator.infoRoom).toBeUndefined();
        navigator.toggleInfoRoom(room(1), { x: 100, y: 200 });
        navigator.previewInfoRoom(room(2), { x: 100, y: 220 });
        expect(navigator.infoRoom?.roomId).toBe(2);
        expect(navigator.infoAnchor).toEqual({ x: 100, y: 220 });
        navigator.toggleInfoRoom(room(2), { x: 100, y: 220 });
        expect(navigator.infoRoom).toBeUndefined();
        navigator.previewInfoRoom(room(1), { x: 100, y: 200 });
        expect(navigator.infoRoom).toBeUndefined();
    });
});
