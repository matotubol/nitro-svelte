import { describe, expect, it } from 'vitest';
import {
    avatarMenuPermissions,
    type AvatarMenuContext,
} from '../avatarMenuPermissions';

const own: AvatarMenuContext = {
    active: true,
    self: true,
    spectator: false,
    clubLevel: 0,
    effect: 0,
    dancing: false,
    posture: 'std',
    canStandUp: false,
    sittingEnabled: true,
};

describe('AS3 avatar action permissions', () => {
    it('shows 67 only with its hotel flag and enables it for an effect-free club member', () => {
        expect(avatarMenuPermissions({ ...own, clubLevel: 1 })['67'].visible).toBe(
            false,
        );
        const member = { ...own, clubLevel: 1, sixSevenEnabled: true };
        expect(avatarMenuPermissions(member)['67'].enabled).toBe(true);
        expect(avatarMenuPermissions({ ...member, effect: 29 })['67'].enabled).toBe(
            false,
        );
    });
    it('offers signs only to self when the hotel enables them', () => {
        expect(avatarMenuPermissions(own).sign_0.visible).toBe(false);
        expect(
            avatarMenuPermissions({ ...own, signsEnabled: true }).sign_17.enabled,
        ).toBe(true);
        expect(
            avatarMenuPermissions({ ...own, signsEnabled: true, self: false }).sign_17
                .visible,
        ).toBe(false);
    });
    it('exposes the appropriate respect row only for an eligible peer', () => {
        const peer = { ...own, self: false, respectLeft: 0, respectCanRefill: true };
        expect(avatarMenuPermissions(peer).replenish_respect.enabled).toBe(true);
        expect(
            avatarMenuPermissions({ ...peer, ignored: true }).replenish_respect.visible,
        ).toBe(false);
        expect(
            avatarMenuPermissions({ ...peer, respectUnlimited: true }).respect.enabled,
        ).toBe(true);
        expect(
            avatarMenuPermissions({ ...peer, respectUnlimited: true }).replenish_respect
                .visible,
        ).toBe(false);
        expect(
            avatarMenuPermissions({ ...peer, respectBusy: true }).replenish_respect
                .enabled,
        ).toBe(false);
    });
    it('separates own expressions from peer whisper', () => {
        expect(avatarMenuPermissions(own).whisper.visible).toBe(false);
        const peer = avatarMenuPermissions({
            ...own,
            self: false,
            friendship: 'available',
        });
        expect(
            Object.entries(peer)
                .filter(([, row]) => row.visible)
                .map(([id]) => id),
        ).toEqual(['whisper', 'friend', 'ignore']);
    });
    it('hides the friend row while unresolved and presents the blocked profile action', () => {
        for (const friendship of [
            'loading',
            'sending',
            'pending',
            'incoming',
            'friends',
        ] as const)
            expect(
                avatarMenuPermissions({ ...own, self: false, friendship }).friend
                    .visible,
            ).toBe(false);
        const blocked = avatarMenuPermissions({
            ...own,
            self: false,
            friendship: 'available',
            blocked: true,
            canTrade: true,
            respectLeft: 3,
        });
        expect(
            Object.entries(blocked)
                .filter(([, row]) => row.visible)
                .map(([id]) => id),
        ).toEqual(['open_profile']);
    });
    it('swaps Ignore for Unignore for an ignored peer', () => {
        const permissions = avatarMenuPermissions({
            ...own,
            self: false,
            ignored: true,
        });
        expect(permissions.ignore.visible).toBe(false);
        expect(permissions.unignore.enabled).toBe(true);
        expect(avatarMenuPermissions(own).ignore.visible).toBe(false);
    });
    it('allows no interaction after teardown or in spectator mode', () => {
        for (const context of [
            { ...own, active: false },
            { ...own, spectator: true },
        ])
            expect(
                Object.values(avatarMenuPermissions(context)).some(row => row.enabled),
            ).toBe(false);
    });
    it('swaps free dance for stop after the server confirms dancing', () => {
        expect(avatarMenuPermissions(own).dance.enabled).toBe(true);
        const dancing = avatarMenuPermissions({ ...own, dancing: true });
        expect(dancing.dance.visible).toBe(false);
        expect(dancing.dance_stop.enabled).toBe(true);
    });
    it('restricts club dances and expressions to the source club membership gate', () => {
        expect(avatarMenuPermissions(own).dance_2.visible).toBe(false);
        expect(avatarMenuPermissions({ ...own, clubLevel: 1 }).dance_2.enabled).toBe(
            true,
        );
        expect(avatarMenuPermissions(own).laugh.enabled).toBe(false);
        expect(avatarMenuPermissions({ ...own, clubLevel: 2 }).laugh.enabled).toBe(
            true,
        );
    });
    it('disables movement expressions for effects and swimming but preserves idle', () => {
        for (const effect of [29, 30, 185]) {
            const rows = avatarMenuPermissions({ ...own, clubLevel: 2, effect });
            expect(rows.wave.enabled).toBe(false);
            expect(rows.sit.visible).toBe(false);
            expect(rows.laugh.enabled).toBe(false);
            expect(rows.dance_1.enabled).toBe(false);
            expect(rows.idle.enabled).toBe(true);
        }
    });
    it('only offers sitting from standing and standing when the engine permits it', () => {
        expect(avatarMenuPermissions(own).sit.visible).toBe(true);
        const seated = avatarMenuPermissions({
            ...own,
            posture: 'sit',
            canStandUp: true,
        });
        expect(seated.sit.visible).toBe(false);
        expect(seated.stand.visible).toBe(true);
        expect(
            avatarMenuPermissions({ ...own, sittingEnabled: false }).sit.visible,
        ).toBe(false);
    });
});
