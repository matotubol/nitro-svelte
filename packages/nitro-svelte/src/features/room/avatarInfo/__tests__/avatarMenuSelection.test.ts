import { RoomObjectCategoryEnum, RoomObjectUserType } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { toggleAvatarMenu, validAvatarMenuTarget } from '../avatarMenuSelection';

const selected = {
    objectId: 7,
    category: RoomObjectCategoryEnum.Unit,
    userType: RoomObjectUserType.User,
};
const unit = { objectId: 7, userType: RoomObjectUserType.User };

describe('avatar menu selection lifecycle', () => {
    it('opens, closes and reopens on successive clicks on the same user', () => {
        let current = toggleAvatarMenu(undefined, selected);
        expect(current).toBe(7);
        current = toggleAvatarMenu(current, selected);
        expect(current).toBeUndefined();
        expect(toggleAvatarMenu(current, selected)).toBe(7);
    });

    it('switches immediately to another selected user', () => {
        expect(toggleAvatarMenu(7, { ...selected, objectId: 8 })).toBe(8);
    });

    it('accepts room object zero as a valid user identity', () => {
        const first = { ...selected, objectId: 0 };
        expect(toggleAvatarMenu(undefined, first)).toBe(0);
        expect(validAvatarMenuTarget(0, first, { ...unit, objectId: 0 })).toBe(0);
    });

    it.each([RoomObjectCategoryEnum.Floor, RoomObjectCategoryEnum.Wall])(
        'dismisses when furniture category %s is selected',
        category => {
            const furniture = { ...selected, category, userType: undefined };
            expect(toggleAvatarMenu(7, furniture)).toBeUndefined();
            expect(validAvatarMenuTarget(7, furniture, unit)).toBeUndefined();
        },
    );

    it.each([RoomObjectUserType.Pet, RoomObjectUserType.Bot])(
        'dismisses for unsupported avatar type %s',
        userType => {
            const other = { ...selected, userType };
            expect(toggleAvatarMenu(7, other)).toBeUndefined();
            expect(
                validAvatarMenuTarget(7, other, { ...unit, userType }),
            ).toBeUndefined();
        },
    );

    it('dismisses on deselection and room reset', () => {
        expect(toggleAvatarMenu(7, undefined)).toBeUndefined();
        expect(validAvatarMenuTarget(7, undefined, unit)).toBeUndefined();
        expect(validAvatarMenuTarget(7, undefined, undefined)).toBeUndefined();
    });

    it('dismisses when the selected unit is removed', () => {
        expect(validAvatarMenuTarget(7, selected, undefined)).toBeUndefined();
    });

    it('rejects mismatched selection or unit identity', () => {
        expect(
            validAvatarMenuTarget(7, { ...selected, objectId: 8 }, unit),
        ).toBeUndefined();
        expect(
            validAvatarMenuTarget(7, selected, { ...unit, objectId: 8 }),
        ).toBeUndefined();
    });

    it('keeps an explicitly dismissed menu closed while selection persists', () => {
        expect(validAvatarMenuTarget(undefined, selected, unit)).toBeUndefined();
        expect(validAvatarMenuTarget(7, selected, unit)).toBe(7);
    });
});
