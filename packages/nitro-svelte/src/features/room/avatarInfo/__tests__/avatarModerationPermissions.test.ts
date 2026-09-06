import { describe, expect, it } from 'vitest';
import {
    avatarModerationPermissions,
    type AvatarModerationContext,
} from '../avatarModerationPermissions';

const peer: AvatarModerationContext = {
    active: true,
    self: false,
    spectator: false,
    privateRoom: true,
    groupRoom: false,
    owner: false,
    controllerLevel: 0,
    targetControllerLevel: 0,
    settings: { whoCanMute: 1, whoCanKick: 1, whoCanBan: 1 },
};
describe('avatar moderation permissions', () => {
    it.each([
        [0, 0, false, false],
        [0, 4, false, true],
        [1, 1, false, true],
        [1, 2, false, false],
        [4, 3, true, true],
        [4, 3, false, false],
        [5, 1, false, true],
        [5, 3, true, true],
        [5, 2, true, false],
    ])('mode %s controller %s group %s allows %s', (setting, level, group, allowed) => {
        const result = avatarModerationPermissions({
            ...peer,
            controllerLevel: Number(level),
            groupRoom: Boolean(group),
            settings: {
                whoCanMute: Number(setting),
                whoCanKick: Number(setting),
                whoCanBan: Number(setting),
            },
        });
        expect(result.kick.enabled).toBe(allowed);
        expect(result.ban_hour.enabled).toBe(allowed);
        expect(result.mute_2min.enabled).toBe(allowed);
    });
    it('everybody applies only to kicking', () => {
        const result = avatarModerationPermissions({
            ...peer,
            settings: { whoCanMute: 2, whoCanKick: 2, whoCanBan: 2 },
        });
        expect(result.kick.enabled).toBe(true);
        expect(result.mute_2min.enabled).toBe(false);
        expect(result.perm_ban.enabled).toBe(false);
    });
    it.each([
        { active: false },
        { self: true },
        { spectator: true },
        { privateRoom: false },
        { targetControllerLevel: 4 },
        { targetControllerLevel: 5 },
        { targetControllerLevel: undefined },
    ])('protects unavailable or protected targets %j', patch => {
        const result = avatarModerationPermissions({ ...peer, owner: true, ...patch });
        expect(Object.values(result).every(action => !action.enabled)).toBe(true);
    });
    it('uses owner announcement and requires settings for moderation', () => {
        expect(avatarModerationPermissions({ ...peer, owner: true }).kick.enabled).toBe(
            true,
        );
        const result = avatarModerationPermissions({
            ...peer,
            owner: true,
            settings: undefined,
        });
        expect(result.kick.enabled).toBe(false);
        expect(result.give_rights.enabled).toBe(true);
    });
    it('only gives/removes normal room rights as owner outside group rooms', () => {
        expect(avatarModerationPermissions(peer).give_rights.enabled).toBe(false);
        expect(
            avatarModerationPermissions({ ...peer, owner: true }).give_rights.enabled,
        ).toBe(true);
        expect(
            avatarModerationPermissions({
                ...peer,
                owner: true,
                targetControllerLevel: 1,
            }).remove_rights.enabled,
        ).toBe(true);
        expect(
            avatarModerationPermissions({
                ...peer,
                owner: true,
                targetControllerLevel: 2,
            }).remove_rights.enabled,
        ).toBe(false);
        expect(
            avatarModerationPermissions({ ...peer, owner: true, groupRoom: true })
                .give_rights.enabled,
        ).toBe(false);
    });
});
