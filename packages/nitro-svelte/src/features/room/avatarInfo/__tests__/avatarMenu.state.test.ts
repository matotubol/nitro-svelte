import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AvatarGenderType,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
} from '@nitrodevco/nitro-api';
import {
    AvatarExpressionComposer,
    DanceComposer,
    SignComposer,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/runtime/config/config.state.svelte';
import { user } from '#base/features/user/user.state.svelte';
import { AVATAR_MENU_SIGN_IDS } from '../avatarMenuPermissions';
import { avatarMenu } from '../avatarMenu.state.svelte';
import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { chat } from '../../chat/chat.state.svelte';
import { roomModeration } from '#base/features/room/roomModeration.state.svelte';
import { friends } from '#base/features/friends/friends.state.svelte';
import { trading } from '../../trading/trading.state.svelte';

const session = vi.hoisted(() => ({
    selected: undefined as { objectId: number; category: number } | undefined,
    isInRoom: true,
    isSpectator: false,
    send: vi.fn(),
}));
vi.mock('#base/features/room/room.state.svelte', () => ({
    room: {
        id: 10,
        controllerLevel: 0,
        isOwner: false,
        get isInRoom() {
            return session.isInRoom;
        },
        get isSpectator() {
            return session.isSpectator;
        },
        stage: { objects: { get: () => ({ getModelValue: () => 0 }) } },
    },
}));
vi.mock('#base/features/room/roomSelection.state.svelte', () => ({
    roomSelection: session,
}));
vi.mock('#base/features/user/user.state.svelte', () => ({
    user: {
        userId: 100,
        clubLevel: 0,
        ignoredUserIds: [],
        info: { respectLeft: 0, accountSafetyLocked: false },
        respect: { unlimited: false, canRefill: false, busy: false },
        ignoreUser: vi.fn(),
        unignoreUser: vi.fn(),
    },
}));
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send: session.send } }));

beforeEach(() => {
    vi.spyOn(trading, 'requestOpen').mockReturnValue(true);
    user.ignoredUserIds = [];
    user.clubLevel = 0;
    user.info.accountSafetyLocked = false;
    friends.reset();
    roomModeration.reset();
    config.values = {};
    roomScope.reset();
    session.send.mockClear();
    session.isInRoom = true;
    session.isSpectator = false;
    session.selected = { objectId: 1, category: RoomObjectCategoryEnum.Unit };
    roomUnits.addUnits(
        [1, 2].map(objectId => ({
            objectId,
            webId: objectId * 100,
            name: objectId === 1 ? 'Me' : 'Peer',
            motto: '',
            figure: '',
            gender: AvatarGenderType.Male,
            userType: RoomObjectUserType.User,
        })),
    );
});

describe('avatar menu actions', () => {
    it('opens trade with the room object ID and rechecks room and account restrictions', () => {
        session.selected = { objectId: 2, category: RoomObjectCategoryEnum.Unit };
        expect(avatarMenu.act('trade', 2)).toBe(false);
        const facts = {
            ownerId: 999,
            groupId: 0,
            canMute: false,
            isGroupMember: false,
            moderation: { whoCanMute: 0, whoCanKick: 0, whoCanBan: 0 },
        };
        roomModeration.setRoomMetadata(10, { ...facts, tradeType: 2 });
        expect(avatarMenu.act('trade', 1)).toBe(false);
        expect(avatarMenu.act('trade', 2)).toBe(true);
        expect(trading.requestOpen).toHaveBeenLastCalledWith(2, 200);
        user.info.accountSafetyLocked = true;
        expect(avatarMenu.act('trade', 2)).toBe(false);
        user.info.accountSafetyLocked = false;
        roomModeration.setRoomMetadata(10, { ...facts, tradeType: 1 });
        expect(avatarMenu.act('trade', 2)).toBe(false);
        roomUnits.setControllerLevel(2, 2);
        expect(avatarMenu.act('trade', 2)).toBe(false);
        roomUnits.setControllerLevel(2, 1);
        expect(avatarMenu.act('trade', 2)).toBe(true);
    });
    it('replaces Add Friend with relationships only after confirmation and sends account IDs', () => {
        session.selected = { objectId: 2, category: RoomObjectCategoryEnum.Unit };
        expect(avatarMenu.act('relationship_heart', 2)).toBe(false);
        friends.updateFriend(200, true);
        expect(avatarMenu.permissions().friend.visible).toBe(false);
        expect(avatarMenu.act('relationship_heart', 2)).toBe(true);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([200, 1]);
        expect(avatarMenu.act('no_relationship', 2)).toBe(true);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([200, 0]);
        friends.updateFriend(200, false);
        expect(avatarMenu.act('relationship_smile', 2)).toBe(false);
    });
    it('requires the hotel flag and club permission for expression 67', () => {
        expect(avatarMenu.act('67', 1)).toBe(false);
        config.values = { 'avatar.expression.67.enabled': true };
        // The own-user double is a nonmember, so an enabled hotel flag alone is insufficient.
        expect(avatarMenu.act('67', 1)).toBe(false);
        user.clubLevel = 1;
        expect(avatarMenu.act('67', 1)).toBe(true);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([67]);
    });
    it('sends every source sign ID unchanged and rechecks configuration before sending', () => {
        expect(avatarMenu.act('sign_0', 1)).toBe(false);
        config.values = { 'avatar.signs.enabled': true };
        for (const id of AVATAR_MENU_SIGN_IDS) {
            expect(avatarMenu.act(`sign_${id}`, 1)).toBe(true);
            const packet = session.send.mock.lastCall?.[0];
            expect(packet).toBeInstanceOf(SignComposer);
            expect(packet.compose()).toEqual([id]);
        }
        session.isSpectator = true;
        expect(avatarMenu.act('sign_17', 1)).toBe(false);
    });
    it('gates on server effects before delayed rendering and clears on the next packet', () => {
        // This stage double remains at effect zero: visual application is delayed.
        roomUnits.setEffect(1, 29);
        expect(avatarMenu.permissions().wave.enabled).toBe(false);
        expect(avatarMenu.act('wave', 1)).toBe(false);
        expect(avatarMenu.act('dance', 1)).toBe(false);
        roomUnits.setEffect(1, 0);
        expect(avatarMenu.act('wave', 1)).toBe(true);
        roomUnits.removeUnit(1);
        expect(roomUnits.unit(1)).toBeUndefined();
    });
    it('sends the existing expression and dance packet payloads for self', () => {
        expect(avatarMenu.act('wave', 1)).toBe(true);
        expect(session.send.mock.calls[0][0]).toBeInstanceOf(AvatarExpressionComposer);
        expect(session.send.mock.calls[0][0].compose()).toEqual([1]);
        expect(avatarMenu.act('dance', 1)).toBe(true);
        expect(session.send.mock.calls[1][0]).toBeInstanceOf(DanceComposer);
        expect(session.send.mock.calls[1][0].compose()).toEqual([1]);
    });
    it('refuses a stale menu after selection changes or target removal', () => {
        session.selected = { objectId: 2, category: RoomObjectCategoryEnum.Unit };
        expect(avatarMenu.act('wave', 1)).toBe(false);
        roomUnits.removeUnit(2);
        expect(avatarMenu.act('whisper', 2)).toBe(false);
        expect(session.send).not.toHaveBeenCalled();
    });
    it('prepares peer whisper without sending a chat line', () => {
        session.selected = { objectId: 2, category: RoomObjectCategoryEnum.Unit };
        expect(avatarMenu.act('whisper', 2)).toBe(true);
        expect(chat.whisperRequest?.name).toBe('Peer');
        expect(session.send).not.toHaveBeenCalled();
    });
    it('clears submenu, draft request, and invalidation state at room teardown', () => {
        avatarMenu.setPage('dance');
        chat.beginWhisper('Peer');
        roomUnits.notifyAvatarStateChanged();
        roomScope.reset();
        expect(avatarMenu.page).toBe('main');
        expect(chat.whisperRequest).toBeUndefined();
        expect(roomUnits.avatarStateRevision).toBe(0);
        expect(avatarMenu.act('wave', 1)).toBe(false);
    });
    it('rechecks spectator permissions immediately before sending', () => {
        session.isSpectator = true;
        expect(avatarMenu.act('wave', 1)).toBe(false);
        expect(session.send).not.toHaveBeenCalled();
    });
});
