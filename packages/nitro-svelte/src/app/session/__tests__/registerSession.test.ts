import { afterEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import {
    BadgePointLimitsEventMessage,
    CatalogPublishedMessage,
    FloorHeightMapMessage,
    GetBadgePointLimitsComposer,
    NavigatorSearchResultBlocksMessage,
    RoomReadyMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';
import { socket } from '#base/runtime/net/socket.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { user, wallet } from '#base/features/user/api';
import { room } from '#base/features/room/api';
import { mountSession, mountNavigatorWindow } from './sessionHarness.svelte';

const disposers: (() => void)[] = [];
afterEach(() => {
    for (const dispose of disposers.splice(0).reverse()) dispose();
    socket.phase = 'idle';
    connectionScope.reset();
    flushSync();
    vi.restoreAllMocks();
});

it('subscribes session domains before releasing traffic, and refreshes once per connection', () => {
    socket.phase = 'idle';
    const subscribe = vi.spyOn(socket, 'subscribe').mockImplementation(() => vi.fn());
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    vi.spyOn(room, 'resumeSession').mockImplementation(() => {});
    const refreshUser = vi.spyOn(user, 'refresh').mockImplementation(() => {});
    const refreshWallet = vi.spyOn(wallet, 'refresh').mockImplementation(() => {});
    const ready = vi.spyOn(socket, 'setReady').mockImplementation(() => {
        const packets = subscribe.mock.calls.map(([packet]) => packet);
        expect(packets).toEqual(
            expect.arrayContaining([
                UserObjectMessage,
                FloorHeightMapMessage,
                RoomReadyMessage,
                CatalogPublishedMessage,
                BadgePointLimitsEventMessage,
            ]),
        );
        expect(packets).not.toContain(NavigatorSearchResultBlocksMessage);
        expect(refreshUser).toHaveBeenCalledTimes(ready.mock.calls.length);
        expect(refreshWallet).toHaveBeenCalledTimes(ready.mock.calls.length);
        socket.phase = 'ready';
    });
    disposers.push(mountSession());
    flushSync();
    expect(ready).not.toHaveBeenCalled();
    const subscriptionCount = subscribe.mock.calls.length;

    socket.phase = 'awaitingHandlers';
    flushSync();
    expect(ready).toHaveBeenCalledOnce();
    flushSync();
    expect(ready).toHaveBeenCalledOnce();
    const badgeLimitRequests = () =>
        send.mock.calls.filter(
            ([packet]) => packet instanceof GetBadgePointLimitsComposer,
        );
    expect(badgeLimitRequests()).toHaveLength(1);

    const code = 'ACH_SessionRespect10';
    i18n.merge({ [`badge_desc_${code}`]: 'For earning respect %limit% times.' });
    const listener = subscribe.mock.calls.find(
        ([packet]) => packet === BadgePointLimitsEventMessage,
    );
    expect(listener).toBeDefined();
    listener?.[1]({ limits: new Map([[code, 1166]]) });
    expect(i18n.badgeDescription(code)).toBe('For earning respect 1166 times.');

    socket.phase = 'reconnecting';
    socket.epoch += 1;
    connectionScope.reset();
    flushSync();
    expect(i18n.badgeDescription(code)).toBe('');
    socket.phase = 'awaitingHandlers';
    flushSync();
    expect(ready).toHaveBeenCalledTimes(2);
    expect(badgeLimitRequests()).toHaveLength(2);
    expect(subscribe).toHaveBeenCalledTimes(subscriptionCount);
});

it('closing a window releases its handlers while session subscriptions remain active', () => {
    socket.phase = 'idle';
    const releases: ReturnType<typeof vi.fn>[] = [];
    const subscribe = vi.spyOn(socket, 'subscribe').mockImplementation(() => {
        const release = vi.fn();
        releases.push(release);
        return release;
    });
    vi.spyOn(socket, 'send').mockImplementation(() => {});
    const closeSession = mountSession();
    disposers.push(closeSession);
    flushSync();
    const sessionCount = releases.length;
    const closeWindow = mountNavigatorWindow();
    disposers.push(closeWindow);
    flushSync();
    expect(subscribe.mock.calls.slice(sessionCount).map(([packet]) => packet)).toEqual([
        NavigatorSearchResultBlocksMessage,
    ]);

    closeWindow();
    disposers.pop();
    expect(releases[sessionCount]).toHaveBeenCalledOnce();
    for (const release of releases.slice(0, sessionCount))
        expect(release).not.toHaveBeenCalled();
    closeSession();
    disposers.pop();
    for (const release of releases) expect(release).toHaveBeenCalledOnce();
});
