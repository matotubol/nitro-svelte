import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    AvatarGenderType,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
} from '@nitrodevco/nitro-api';
import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { avatarModeration } from '../avatarModeration.state.svelte';
import type { AvatarModerationAction } from '../avatarModerationPermissions';

const session = vi.hoisted(() => ({
    selected: undefined as { objectId: number; category: number } | undefined,
    isInRoom: true,
    isSpectator: false,
    isOwner: true,
    id: 42,
    controllerLevel: 4,
    send: vi.fn(),
}));
vi.mock('#base/features/room/room.state.svelte', () => ({ room: session }));
vi.mock('#base/features/room/roomSelection.state.svelte', () => ({
    roomSelection: session,
}));
vi.mock('#base/features/user/user.state.svelte', () => ({ user: { userId: 100 } }));
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send: session.send } }));
vi.mock('#base/features/room/roomModeration.state.svelte', () => ({
    roomModeration: {
        current: {
            ownerId: 100,
            groupId: 0,
            moderation: { whoCanMute: 1, whoCanKick: 1, whoCanBan: 1 },
        },
    },
}));
beforeEach(() => {
    roomScope.reset();
    session.send.mockClear();
    session.isInRoom = true;
    session.isSpectator = false;
    session.isOwner = true;
    session.controllerLevel = 4;
    session.selected = { objectId: 2, category: RoomObjectCategoryEnum.Unit };
    roomUnits.addUnits([
        {
            objectId: 2,
            webId: 200,
            name: 'Peer',
            motto: '',
            figure: '',
            gender: AvatarGenderType.Male,
            userType: RoomObjectUserType.User,
            controllerLevel: 0,
        },
    ]);
});
describe('avatar moderation dispatch', () => {
    it.each(['kick', 'mute_5min', 'ban_day'] as const)(
        'lets a rights holder use %s without granting ownership',
        action => {
            session.isOwner = false;
            session.controllerLevel = 1;
            expect(avatarModeration.act(action, 2)).toBe(true);
            expect(avatarModeration.permissions().give_rights.enabled).toBe(false);
            expect(avatarModeration.permissions().remove_rights.enabled).toBe(false);
        },
    );
    it('does not expose visitor actions unsupported by Turbo moderation', () => {
        session.isOwner = false;
        session.controllerLevel = 0;
        expect(avatarModeration.act('kick', 2)).toBe(false);
        expect(session.send).not.toHaveBeenCalled();
    });
    it.each<[AvatarModerationAction, (number | string)[]]>([
        ['kick', [200]],
        ['give_rights', [200]],
        ['mute_2min', [200, 42, 2]],
        ['mute_5min', [200, 42, 5]],
        ['mute_10min', [200, 42, 10]],
        ['ban_hour', [200, 42, 'RWUAM_BAN_USER_HOUR']],
        ['ban_day', [200, 42, 'RWUAM_BAN_USER_DAY']],
        ['perm_ban', [200, 42, 'RWUAM_BAN_USER_PERM']],
    ])('sends verified %s payload', (action, payload) => {
        expect(avatarModeration.act(action, 2)).toBe(true);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual(payload);
    });
    it('removes one user with the count-prefixed rights payload', () => {
        roomUnits.setControllerLevel(2, 1);
        expect(avatarModeration.act('remove_rights', 2)).toBe(true);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([1, 200]);
    });
    it('rechecks selection, target rights, spectator state and room lifetime', () => {
        expect(avatarModeration.act('kick', 3)).toBe(false);
        session.isSpectator = true;
        expect(avatarModeration.act('kick', 2)).toBe(false);
        session.isSpectator = false;
        roomUnits.setControllerLevel(2, 4);
        expect(avatarModeration.act('kick', 2)).toBe(false);
        roomScope.reset();
        expect(avatarModeration.act('kick', 2)).toBe(false);
        expect(session.send).not.toHaveBeenCalled();
    });
});
