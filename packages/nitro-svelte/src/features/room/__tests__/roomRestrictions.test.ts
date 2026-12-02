import { expect, it, vi } from 'vitest';
import {
    AvatarGenderType,
    RoomObjectUserType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { projectRoomRestrictions } from '../roomRestrictions';

it('projects block and ignore independently on the current human room object', () => {
    const updateUserAction = vi.fn();
    const stage = { update: { updateUserAction } } as unknown as RoomStage;
    const units = [
        RoomObjectUserType.User,
        RoomObjectUserType.Pet,
        RoomObjectUserType.Bot,
        RoomObjectUserType.RentableBot,
    ].map((userType, index) => ({
        objectId: index + 7,
        webId: 200,
        name: 'Peer',
        motto: '',
        figure: '',
        gender: AvatarGenderType.Male,
        userType,
    }));
    const blocked = new Set([200]);
    const isBlocked = (id: number) => blocked.has(id);
    projectRoomRestrictions(stage, units, [200], isBlocked);
    expect(updateUserAction.mock.calls).toEqual([
        [7, RoomObjectVariableEnum.Blocked, 1],
        [7, RoomObjectVariableEnum.FigureIsMuted, 1],
    ]);
    updateUserAction.mockClear();
    projectRoomRestrictions(stage, units, [], isBlocked);
    expect(updateUserAction.mock.calls).toEqual([
        [7, RoomObjectVariableEnum.Blocked, 1],
        [7, RoomObjectVariableEnum.FigureIsMuted, 0],
    ]);
    updateUserAction.mockClear();
    projectRoomRestrictions(undefined, units, [200], isBlocked);
    projectRoomRestrictions(stage, [], [200], isBlocked);
    expect(updateUserAction).not.toHaveBeenCalled();
    blocked.clear();
    projectRoomRestrictions(stage, [{ ...units[0], objectId: 12 }], [200], isBlocked);
    expect(updateUserAction.mock.calls).toEqual([
        [12, RoomObjectVariableEnum.Blocked, 0],
        [12, RoomObjectVariableEnum.FigureIsMuted, 1],
    ]);
});
