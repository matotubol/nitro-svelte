import { AvatarGenderType } from '@nitrodevco/nitro-api';
import { beforeEach, expect, it, vi } from 'vitest';
import {
    AcceptFriendResultMessage,
    ExtendedProfileMessage,
    FriendListFragmentMessage,
    FriendListUpdateMessage,
    FriendRequestsMessage,
    MessengerErrorMessage,
    NewFriendRequestMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';
import { friends } from '../friends.state.svelte';
import { friendsHandler } from '../handlers/friends.handler.svelte';
import { incomingHeaderOf, incomingPacketFor } from '#base/runtime/net/packetRegistry';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';

const send = vi.hoisted(() => vi.fn());
const handlers = vi.hoisted(() => new Map<unknown, (data: any) => void>());
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send } }));
vi.mock('#base/features/user/user.state.svelte', () => ({
    user: { userId: 100, ignoredUserIds: [999] },
}));
vi.mock('#base/runtime/net/listen.svelte', () => ({
    listen: (packet: unknown, handler: (data: any) => void) =>
        handlers.set(packet, handler),
}));
const request = { playerId: 200, name: 'Peer', figure: 'figure' };
const ready = () => {
    friends.receiveFragment(1, 0, []);
    friends.receiveRequests([], true);
};

it('keeps confirmed relationship deltas over older snapshot fragments and clears removed friends', () => {
    friends.receiveFragment(2, 1, [300], { 300: 2 });
    friends.updateFriend(200, true, 3);
    friends.receiveFragment(2, 0, [200], { 200: 1 });
    expect(friends.relationships).toEqual({ 200: 3, 300: 2 });
    expect(friends.setRelationship(200, 1)).toBe(true);
    expect(friends.relationships[200]).toBe(3);
    expect(friends.setRelationship(200, 4)).toBe(false);
    friends.updateFriend(200, false);
    expect(friends.relationships[200]).toBeUndefined();
});

beforeEach(() => {
    connectionScope.reset();
    send.mockClear();
    handlers.clear();
    friendsHandler();
});

it('registers every consumed incoming packet with the actual socket registry', () => {
    for (const packet of handlers.keys()) {
        const header = incomingHeaderOf(packet as typeof NewFriendRequestMessage);
        expect(header).toBeDefined();
        expect(incomingPacketFor(header!)).toBe(packet);
    }
});

it('initializes once per connection and waits for both snapshots', () => {
    handlers.get(UserObjectMessage)!({});
    handlers.get(UserObjectMessage)!({});
    expect(send.mock.calls.map(call => call[0].constructor.name)).toEqual([
        'MessengerInitComposer',
        'GetFriendRequestsComposer',
    ]);
    expect(friends.status(200)).toBe('loading');
    handlers.get(FriendListFragmentMessage)!({
        totalFragments: 1,
        fragmentIndex: 0,
        fragment: [],
    });
    expect(friends.status(200)).toBe('loading');
    handlers.get(FriendRequestsMessage)!({ requests: [] });
    expect(friends.status(200)).toBe('available');
});

it('sends stable account IDs once, blocks invalid/self/ignored targets, and waits for friendship confirmation', () => {
    ready();
    for (const id of [0, -1, 1.5, 100, 999]) expect(friends.request(id)).toBe(false);
    expect(friends.request(200)).toBe(true);
    expect(send.mock.lastCall?.[0].compose()).toEqual([200]);
    expect(friends.request(200)).toBe(false);
    expect(friends.status(200)).toBe('sending');
    roomScope.reset();
    expect(friends.status(200)).toBe('sending');
    handlers.get(FriendListUpdateMessage)!({
        updates: [{ friendId: 200, actionType: 1 }],
    });
    expect(friends.status(200)).toBe('friends');
    expect(friends.pendingIds).toEqual([]);
    expect(friends.request(200)).toBe(false);
});

it('reconciles the sender after decline and permits a fresh request for the same account', () => {
    ready();
    const profile = (id: number, sent: boolean) =>
        handlers.get(ExtendedProfileMessage)!({
            userId: id,
            userName: 'Peer ' + id,
            isFriend: false,
            isFriendRequestSent: sent,
        });
    expect(friends.request(200)).toBe(true);
    profile(200, false);
    expect(friends.status(200)).toBe('sending');
    expect(friends.needsRequestRefresh(200)).toBe(true);
    profile(200, true);
    expect(friends.status(200)).toBe('pending');
    expect(friends.sentNotices).toEqual(['Peer 200']);
    expect(friends.request(200)).toBe(false);
    profile(300, true); // Pre-existing outgoing request from this account.
    expect(friends.needsRequestRefresh(200)).toBe(true);
    profile(200, false);
    expect(friends.status(200)).toBe('available');
    expect(friends.status(300)).toBe('pending');
    expect(friends.request(200)).toBe(true);
    friends.requestFailed(3);
    expect(friends.status(300)).toBe('pending');
});

it('rechecks a send whose reply was lost and releases timers on disconnect', () => {
    vi.useFakeTimers();
    try {
        ready();
        friends.request(200);
        vi.advanceTimersByTime(10000);
        expect(send.mock.lastCall?.[0].constructor.name).toBe(
            'GetExtendedProfileComposer',
        );
        expect(send.mock.lastCall?.[0].compose()).toEqual([200]);
        friends.request(201);
        connectionScope.reset();
        const count = send.mock.calls.length;
        vi.advanceTimersByTime(10000);
        expect(send).toHaveBeenCalledTimes(count);
    } finally {
        vi.useRealTimers();
    }
});

it('keeps dismissed request identity across snapshots but gives a retry a new bubble', () => {
    ready();
    friends.receiveRequests([request]);
    const first = friends.requests[0];
    friends.receiveRequests([{ ...request }], true);
    expect(friends.requests[0]).toBe(first);
    friends.respond(200, false);
    friends.receiveRequests([request]);
    expect(friends.requests[0]).not.toBe(first);
});

it('deduplicates incoming requests, accepts by account ID, and removes only after confirmation', () => {
    ready();
    handlers.get(NewFriendRequestMessage)!({ request });
    handlers.get(NewFriendRequestMessage)!({
        request: { ...request, name: 'Renamed' },
    });
    expect(friends.requests).toHaveLength(1);
    expect(friends.requests[0].name).toBe('Renamed');
    expect(friends.status(200)).toBe('incoming');
    expect(friends.respond(200, true)).toBe(true);
    expect(send.mock.lastCall?.[0].compose()).toEqual([1, 200]);
    expect(friends.respond(200, true)).toBe(false);
    expect(friends.requests).toHaveLength(1);
    handlers.get(AcceptFriendResultMessage)!({
        failures: [{ playerId: 200, errorCode: 1 }],
    });
    expect(friends.acceptingIds).toEqual([]);
    expect(friends.error).toContain('full');
    expect(friends.respond(200, true)).toBe(true);
    friends.updateFriend(200, true);
    expect(friends.requests).toEqual([]);
    expect(friends.acceptingIds).toEqual([]);
});

it('declines just the chosen request and leaves others available', () => {
    ready();
    friends.receiveRequests([request, { ...request, playerId: 201 }]);
    expect(friends.respond(200, false)).toBe(true);
    expect(send.mock.lastCall?.[0].compose()).toEqual([false, 1, 200]);
    expect(friends.requests.map(item => item.playerId)).toEqual([201]);
    expect(friends.respond(200, false)).toBe(false);
});

it('reconciles reordered fragments with updates received during initial load', () => {
    friends.receiveRequests([], true);
    friends.receiveFragment(2, 1, [201]);
    friends.updateFriend(200, false);
    friends.updateFriend(202, true);
    friends.receiveFragment(2, 0, [200]);
    expect(friends.friendIds).toEqual([201, 202]);
    expect(friends.status(200)).toBe('available');
});

it('recovers rejected outgoing requests and clears account state on reconnect', () => {
    ready();
    friends.request(200);
    handlers.get(MessengerErrorMessage)!({ clientMessageId: 0, errorCode: 3 });
    expect(friends.status(200)).toBe('available');
    expect(friends.error).toContain('not accepting');
    friends.receiveRequests([request]);
    connectionScope.reset();
    expect(friends.requests).toEqual([]);
    expect(friends.error).toBe('');
    expect(friends.status(200)).toBe('loading');
});

it('keeps newer presence over snapshot fragments, preserves presence order and removes stale entries', () => {
    const alice = {
        playerId: 200,
        name: 'Alice',
        figure: '',
        gender: AvatarGenderType.Female,
        isOnline: true,
        canFollow: true,
        motto: '',
    };
    const bob = { ...alice, playerId: 300, name: 'bob' };
    friends.receiveFragment(2, 0, [300], {}, [bob]);
    friends.updateFriend(200, true, undefined, { ...alice, isOnline: false });
    friends.receiveFragment(2, 1, [200], {}, [alice]);
    expect(friends.onlineFriends.map(friend => friend.name)).toEqual(['bob']);
    friends.updateFriend(200, true, undefined, alice);
    expect(friends.onlineFriends.map(friend => friend.name)).toEqual(['Alice', 'bob']);
    friends.updateFriend(300, false);
    expect(friends.summaries[300]).toBeUndefined();
    connectionScope.reset();
    expect(friends.onlineFriends).toEqual([]);
});

it('sends find and permitted follow actions and clears notices on reconnect', () => {
    friends.findNewFriends();
    expect(send.mock.calls.at(-1)![0].compose()).toEqual([]);
    expect(send.mock.calls.at(-1)![0].constructor.name).toBe('FindNewFriendsComposer');
    friends.receiveFindResult(false);
    expect(friends.findResult).toBe(false);
    expect(friends.follow(200)).toBe(false);
    const summary = {
        playerId: 200,
        name: 'Alice',
        figure: '',
        gender: AvatarGenderType.Female,
        isOnline: true,
        canFollow: true,
        motto: '',
    };
    friends.receiveFragment(1, 0, [200], {}, [summary]);
    expect(friends.follow(200)).toBe(true);
    expect(send.mock.calls.at(-1)![0].compose()).toEqual([200]);
    friends.updateFriend(200, true, undefined, { ...summary, canFollow: false });
    expect(friends.follow(200)).toBe(false);
    connectionScope.reset();
    expect(friends.findResult).toBeNull();
});

it('keeps snapshot order, prepends newly online friends, and appends new friendships like AS3', () => {
    const summary = (playerId: number, name: string) => ({
        playerId,
        name,
        figure: '',
        gender: AvatarGenderType.Male,
        isOnline: true,
        canFollow: true,
        motto: '',
    });
    friends.receiveFragment(1, 0, [400, 200], {}, [
        summary(400, 'Zed'),
        summary(200, 'Amy'),
    ]);
    expect(friends.onlineFriends.map(friend => friend.name)).toEqual(['Zed', 'Amy']);
    friends.updateFriend(200, true, undefined, summary(200, 'Amy'));
    expect(friends.onlineFriends.map(friend => friend.name)).toEqual(['Zed', 'Amy']);
    friends.updateFriend(300, true, undefined, summary(300, 'Bob'));
    friends.updateFriend(500, true, undefined, summary(500, 'Cat'), true);
    expect(friends.onlineFriends.map(friend => friend.name)).toEqual([
        'Bob',
        'Zed',
        'Amy',
        'Cat',
    ]);
});
