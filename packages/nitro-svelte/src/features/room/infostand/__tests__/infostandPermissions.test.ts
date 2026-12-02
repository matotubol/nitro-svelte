import { describe, expect, it } from 'vitest';
import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
import { infostandFurniturePermissions } from '../infostandPermissions';
const guest = {
    category: RoomObjectCategoryEnum.Floor,
    owned: false,
    roomOwner: false,
    controllerLevel: 0,
    moderator: false,
    spectator: false,
    stickie: false,
    usagePolicy: 0,
    useEnabled: true,
};
describe('AS3 furniture permissions', () => {
    it('hides manipulation for guests', () => {
        expect(infostandFurniturePermissions(guest)).toEqual({
            move: false,
            rotate: false,
            pickup: false,
            eject: false,
            use: false,
        });
    });
    it('allows an item owner without rights to pick up their own furniture', () => {
        expect(infostandFurniturePermissions({ ...guest, owned: true })).toMatchObject({
            move: false,
            rotate: false,
            pickup: true,
            eject: false,
        });
    });
    it('uses eject for a room owner returning another player’s item', () => {
        expect(
            infostandFurniturePermissions({ ...guest, roomOwner: true }),
        ).toMatchObject({ pickup: true, eject: true });
    });
    it('rights allow moving but require level three for ejection', () => {
        expect(
            infostandFurniturePermissions({ ...guest, controllerLevel: 1 }),
        ).toMatchObject({ move: true, pickup: false });
        expect(
            infostandFurniturePermissions({ ...guest, controllerLevel: 3 }),
        ).toMatchObject({ pickup: true, eject: true });
    });
    it('never rotates wall items or picks up stickies', () => {
        expect(
            infostandFurniturePermissions({
                ...guest,
                owned: true,
                category: RoomObjectCategoryEnum.Wall,
                controllerLevel: 1,
                stickie: true,
            }),
        ).toMatchObject({ move: true, rotate: false, pickup: false });
    });
    it('guards use by configuration and usage policy', () => {
        expect(infostandFurniturePermissions({ ...guest, usagePolicy: 2 }).use).toBe(
            true,
        );
        expect(infostandFurniturePermissions({ ...guest, usagePolicy: 1 }).use).toBe(
            false,
        );
        expect(
            infostandFurniturePermissions({
                ...guest,
                usagePolicy: 1,
                controllerLevel: 1,
            }).use,
        ).toBe(true);
        expect(
            infostandFurniturePermissions({
                ...guest,
                usagePolicy: 2,
                useEnabled: false,
            }).use,
        ).toBe(false);
    });
    it('spectators cannot manipulate furniture even with rights', () => {
        expect(
            infostandFurniturePermissions({
                ...guest,
                roomOwner: true,
                spectator: true,
                usagePolicy: 2,
            }),
        ).toMatchObject({ move: false, rotate: false, pickup: false, use: false });
    });
});
