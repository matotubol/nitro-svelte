import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import {
    GetGuestRoomComposer,
    GetGuestRoomResultMessage,
    GetHabboGroupDetailsComposer,
    HabboGroupDetailsMessage,
    IncomingHeader,
    RoomEntryInfoMessage,
    RoomInfoUpdatedMessage,
    type HabboGroupDetailsMessageType,
} from '@nitrodevco/nitro-packets';
import { flushSync } from 'svelte';
import { afterEach, expect, it, vi } from 'vitest';
import { groupRoom } from '#base/features/groups/groupRoom.state.svelte';
import { groups } from '#base/features/groups/groups.state.svelte';
import { room } from '#base/features/room/api';
import { socket } from '#base/runtime/net/socket.svelte';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import { connectionScope } from '#base/runtime/session/scopes';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { mountSession } from './sessionHarness.svelte';

const details: HabboGroupDetailsMessageType = {
    guildId: 19,
    isGuild: true,
    guildType: 0,
    name: 'Readers',
    description: '',
    badgeCode: 'b09024s32024',
    roomId: 42,
    roomName: 'Library',
    status: 0,
    memberCount: 1,
    isFavourite: false,
    createdAt: '25/11/2026',
    isOwner: false,
    isAdmin: false,
    ownerName: 'Owner',
    openDetails: false,
    membersCanDecorate: false,
    pendingMemberCount: 0,
    hasForum: true,
    memberLimit: 5000,
};

function roomInfo(roomId: number, entered: boolean, guildId = -1) {
    const bytes = encodePacket(IncomingHeader.GetGuestRoomResultMessage, [
        entered,
        roomId,
        'Library',
        5,
        'Owner',
        0,
        1,
        25,
        '',
        0,
        0,
        0,
        1,
        0,
        guildId > 0 ? 2 : 0,
        ...(guildId > 0 ? [guildId, 'Readers', 'b09024s32024'] : []),
        false,
        false,
        false,
        false,
        0,
        0,
        0,
        false,
        0,
        0,
        0,
        50,
        0,
    ]);
    const wrapper = decodePackets(bytes).wrappers[0];
    const data = new GetGuestRoomResultMessage().parse(wrapper);
    expect(wrapper.bytesAvailable).toBe(false);
    return data;
}

let teardown: (() => void) | undefined;
function session() {
    const send = vi.spyOn(socket, 'send').mockImplementation(() => {});
    const subscribe = vi.spyOn(socket, 'subscribe');
    teardown = mountSession();
    flushSync();
    return {
        send,
        deliver<T extends object>(packet: IncomingPacketConstructor<T>, data: T) {
            const listeners = subscribe.mock.calls.filter(([type]) => type === packet);
            expect(listeners.length).toBeGreaterThan(0);
            for (const [, listener] of listeners) listener(data);
        },
    };
}

afterEach(() => {
    teardown?.();
    socket.phase = 'idle';
    connectionScope.reset();
    vi.restoreAllMocks();
});

it('keeps Join pending when a background room refresh precedes the membership acknowledgement', () => {
    const { deliver } = session();
    socket.phase = 'ready';
    room.connect(42);
    deliver(GetGuestRoomResultMessage, roomInfo(42, true, 19));
    deliver(HabboGroupDetailsMessage, details);
    groups.join(details, true);
    expect(groups.pending?.kind).toBe('membership');
    deliver(HabboGroupDetailsMessage, details);
    expect(groups.pending?.kind).toBe('membership');
    deliver(HabboGroupDetailsMessage, { ...details, status: 1 });
    expect(groups.pending).toBeUndefined();
    expect(groupRoom.detail?.status).toBe(1);
});

it('opens the room card from the entered-room reply without opening or changing the group window', () => {
    const { deliver, send } = session();
    room.connect(42);
    deliver(RoomEntryInfoMessage, { roomId: 42, isOwner: false });
    const request = send.mock.calls
        .flat()
        .find(packet => packet instanceof GetGuestRoomComposer);
    expect(request?.compose()).toEqual([42, true, false]);
    send.mockClear();
    deliver(GetGuestRoomResultMessage, roomInfo(42, false, 19));
    deliver(GetGuestRoomResultMessage, roomInfo(8, true, 19));
    expect(send).not.toHaveBeenCalled();
    deliver(GetGuestRoomResultMessage, roomInfo(42, true, 19));
    expect(send).toHaveBeenCalledExactlyOnceWith(
        expect.any(GetHabboGroupDetailsComposer),
    );
    expect(send.mock.calls[0][0].compose()).toEqual([19, false]);
    deliver(HabboGroupDetailsMessage, { ...details, roomId: 99 });
    expect(groupRoom.detail).toBeUndefined();
    deliver(HabboGroupDetailsMessage, details);
    expect(groupRoom.detail?.name).toBe('Readers');
    expect(windows.isVisible('groups')).toBe(false);
    expect(groups.detail).toBeUndefined();
    room.connect(42);
    deliver(HabboGroupDetailsMessage, details);
    expect(groupRoom.detail).toBeUndefined();
    deliver(GetGuestRoomResultMessage, roomInfo(42, true, 19));
    deliver(HabboGroupDetailsMessage, { ...details, status: 1 });
    expect(groupRoom.detail?.status).toBe(1);
    room.close();
    expect(groupRoom.detail).toBeUndefined();
});

it('updates an occupied room when it becomes a headquarters and clears it when the group disappears', () => {
    const { deliver, send } = session();
    room.connect(42);
    deliver(GetGuestRoomResultMessage, roomInfo(42, true));
    expect(groupRoom.detail).toBeUndefined();
    deliver(RoomInfoUpdatedMessage, { roomId: 42 });
    expect(send.mock.calls.at(-1)?.[0].compose()).toEqual([42, true, false]);
    deliver(GetGuestRoomResultMessage, roomInfo(42, true, 19));
    deliver(HabboGroupDetailsMessage, details);
    deliver(GetGuestRoomResultMessage, roomInfo(8, false));
    expect(groupRoom.detail?.guildId).toBe(19);
    deliver(GetGuestRoomResultMessage, roomInfo(42, true));
    deliver(HabboGroupDetailsMessage, details);
    expect(groupRoom.detail).toBeUndefined();
});
