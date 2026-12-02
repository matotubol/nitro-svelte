import { afterEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { navigator } from '../navigator.state.svelte';
import { NAVIGATOR_DEFAULT_SEARCH_CODE } from '../navigatorSearchCode';
import { openNavigator } from './navigatorSearchHarness.svelte';

let close: (() => void) | undefined;
afterEach(() => {
    close?.();
    close = undefined;
    socket.phase = 'idle';
    connectionScope.reset();
    vi.restoreAllMocks();
});

it('refreshes the current list on each open without re-searching on result changes', () => {
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    socket.phase = 'ready';
    navigator.setSearchResult('hotel_view', 'owner:frank', []);

    close = openNavigator();
    flushSync();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].compose()).toEqual(['hotel_view', 'owner:frank']);
    expect(navigator.isSearching).toBe(true);

    navigator.setSearchResult('hotel_view', 'owner:frank', []);
    flushSync();
    expect(send).toHaveBeenCalledTimes(1);

    close();
    close = openNavigator();
    flushSync();
    expect(send).toHaveBeenCalledTimes(2);
    expect(send.mock.calls[1][0].compose()).toEqual(['hotel_view', 'owner:frank']);
    expect(navigator.filterText).toBe('frank');
});

it('refreshes again after closing before a response and waits for reconnect readiness', () => {
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    socket.phase = 'authenticating';
    close = openNavigator();
    flushSync();
    expect(send).not.toHaveBeenCalled();

    socket.phase = 'ready';
    flushSync();
    expect(send.mock.calls[0][0].compose()).toEqual([
        NAVIGATOR_DEFAULT_SEARCH_CODE,
        '',
    ]);

    close();
    expect(navigator.isSearching).toBe(false);
    close = openNavigator();
    flushSync();
    expect(send).toHaveBeenCalledTimes(2);

    socket.phase = 'reconnecting';
    flushSync();
    connectionScope.reset();
    socket.phase = 'ready';
    flushSync();
    expect(send).toHaveBeenCalledTimes(3);
});

it('waits for the mounted search listener before opening the hottest group rooms', () => {
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    socket.phase = 'ready';
    navigator.openSearch('groups');
    expect(send).not.toHaveBeenCalled();

    close = openNavigator();
    flushSync();
    expect(send.mock.calls.map(([packet]) => packet.compose())).toEqual([
        ['groups', ''],
    ]);
    navigator.openSearch('groups');
    expect(send.mock.calls.map(([packet]) => packet.compose())).toEqual([
        ['groups', ''],
        ['groups', ''],
    ]);

    close();
    close = undefined;
    navigator.openSearch('groups');
    connectionScope.reset();
    close = openNavigator();
    flushSync();
    expect(send.mock.calls.at(-1)?.[0].compose()).toEqual([
        NAVIGATOR_DEFAULT_SEARCH_CODE,
        '',
    ]);
});
