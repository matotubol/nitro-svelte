import {
    AvatarGenderType,
    RoomObjectUserType,
    AvatarStatusKeyEnum,
} from '@nitrodevco/nitro-api';
import {
    GetGuestRoomResultMessage,
    RoomEntryInfoMessage,
    RoomInfoUpdatedMessage,
    UserUpdateMessage,
} from '@nitrodevco/nitro-packets';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { roomModeration } from '../roomModeration.state.svelte';
import { roomUnits } from '../roomUnits.state.svelte';
import { roomModerationHandler } from '../handlers/roomModeration.handler.svelte';
import { roomUsersHandler } from '../handlers/roomUsers.handler.svelte';

const session = vi.hoisted(() => ({ id: 0, stage: undefined }));
const handlers = vi.hoisted(() => new Map<unknown, (data: object) => void>());
const requestRoomInfo = vi.hoisted(() => vi.fn());
vi.mock('../roomEntry.state.svelte', () => ({
    roomEntry: { requestRoomInfo },
}));
vi.mock('../room.state.svelte', () => ({ room: session }));
vi.mock('#base/features/user/user.state.svelte', () => ({ user: { userId: 1 } }));
vi.mock('#base/runtime/net/listen.svelte', () => ({
    listen: (packet: unknown, callback: (data: object) => void) =>
        handlers.set(packet, callback),
}));
const facts = {
    ownerId: 1,
    groupId: 0,
    moderation: { whoCanMute: 0, whoCanKick: 1, whoCanBan: 0 },
    canMute: false,
    isGroupMember: false,
};

beforeEach(() => {
    connectionScope.reset();
    session.id = 0;
    handlers.clear();
    requestRoomInfo.mockClear();
    roomModerationHandler();
    roomUsersHandler();
});

describe('shared room moderation facts', () => {
    it('fetches moderation facts on normal entry without requiring a navigator preview', () => {
        session.id = 10;
        expect(roomModeration.current).toBeUndefined();
        const entered = handlers.get(RoomEntryInfoMessage)!;
        entered({ roomId: 20, isOwner: false });
        expect(requestRoomInfo).not.toHaveBeenCalled();
        entered({ roomId: 10, isOwner: true });
        expect(requestRoomInfo).toHaveBeenCalledExactlyOnceWith(10, 'entered');
        handlers.get(GetGuestRoomResultMessage)!({
            roomInfo: { roomId: 10, ownerId: 1, groupId: 0 },
            ...facts,
        });
        expect(roomModeration.current).toEqual(facts);
        requestRoomInfo.mockClear();
        entered({ roomId: 10, isOwner: true });
        expect(requestRoomInfo).toHaveBeenCalledExactlyOnceWith(10, 'entered');
    });
    it('refreshes moderation settings after the active room changes its settings', () => {
        session.id = 10;
        roomModeration.setRoomMetadata(10, facts);
        const update = handlers.get(RoomInfoUpdatedMessage)!;
        update({ roomId: 20 });
        expect(requestRoomInfo).not.toHaveBeenCalled();
        update({ roomId: 10 });
        expect(requestRoomInfo).toHaveBeenCalledExactlyOnceWith(10, 'entered');
        handlers.get(GetGuestRoomResultMessage)!({
            roomInfo: { roomId: 10, ownerId: 1, groupId: 0 },
            ...facts,
            moderation: { whoCanMute: 1, whoCanKick: 1, whoCanBan: 1 },
        });
        expect(roomModeration.current?.moderation.whoCanMute).toBe(1);
        expect(roomModeration.current?.moderation.whoCanBan).toBe(1);
    });
    it('retains preview metadata through room entry without applying offroom previews', () => {
        const receive = handlers.get(GetGuestRoomResultMessage)!;
        receive({ roomInfo: { roomId: 10, ownerId: 1, groupId: 0 }, ...facts });
        roomScope.reset();
        session.id = 10;
        expect(roomModeration.current).toEqual(facts);
        receive({ roomInfo: { roomId: 20, ownerId: 2, groupId: 99 }, ...facts });
        expect(roomModeration.current?.ownerId).toBe(1);
        session.id = 20;
        expect(roomModeration.current?.ownerId).toBe(2);
        expect(roomModeration.current?.groupId).toBe(99);
    });
    it('clears all cached facts on connection reset', () => {
        roomModeration.setRoomMetadata(10, facts);
        session.id = 10;
        connectionScope.reset();
        expect(roomModeration.current).toBeUndefined();
    });
    it('bounds preview metadata to 64 recently updated rooms', () => {
        for (let id = 1; id <= 65; id++) roomModeration.setRoomMetadata(id, facts);
        session.id = 1;
        expect(roomModeration.current).toBeUndefined();
        session.id = 2;
        expect(roomModeration.current).toEqual(facts);
        session.id = 65;
        expect(roomModeration.current).toEqual(facts);
    });
    it('updates target rights even before the stage exists, clearing absent and invalid statuses', () => {
        roomUnits.addUnits([
            {
                objectId: 7,
                webId: 70,
                name: 'Target',
                motto: '',
                figure: '',
                gender: AvatarGenderType.Unisex,
                userType: RoomObjectUserType.User,
            },
        ]);
        const receive = handlers.get(UserUpdateMessage)!;
        const update = (value?: string) =>
            receive({
                updates: [
                    {
                        objectId: 7,
                        actions:
                            value === undefined
                                ? []
                                : [{ key: AvatarStatusKeyEnum.FlatControl, value }],
                    },
                ],
            });
        update('4');
        expect(roomUnits.unit(7)?.controllerLevel).toBe(4);
        update('1');
        expect(roomUnits.unit(7)?.controllerLevel).toBe(1);
        update();
        expect(roomUnits.unit(7)?.controllerLevel).toBe(0);
        for (const value of ['bad', '-1', '1.5', 'Infinity']) {
            update(value);
            expect(roomUnits.unit(7)?.controllerLevel).toBe(0);
        }
        roomScope.reset();
        expect(roomUnits.unit(7)).toBeUndefined();
    });
});
