import { expect, it, vi } from 'vitest';
import {
    AvatarGenderType,
    RoomObjectUserType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { projectRoomIgnores } from '../roomIgnore';

it('maps account ids to room objects, clears unignore, and excludes pets and bots', () => {
    const updateUserAction = vi.fn();
    const stage = { update: { updateUserAction } } as unknown as RoomStage;
    const units = [
        RoomObjectUserType.User,
        RoomObjectUserType.Pet,
        RoomObjectUserType.Bot,
    ].map((userType, index) => ({
        objectId: index + 7,
        webId: 200,
        name: 'Peer',
        motto: '',
        figure: '',
        gender: AvatarGenderType.Male,
        userType,
    }));
    projectRoomIgnores(stage, units, [200]);
    expect(updateUserAction.mock.calls).toEqual([
        [7, RoomObjectVariableEnum.FigureIsMuted, 1],
    ]);
    projectRoomIgnores(stage, units, []);
    expect(updateUserAction).toHaveBeenLastCalledWith(
        7,
        RoomObjectVariableEnum.FigureIsMuted,
        0,
    );
    updateUserAction.mockClear();
    projectRoomIgnores(undefined, units, [200]);
    projectRoomIgnores(stage, [], [200]);
    expect(updateUserAction).not.toHaveBeenCalled();
    projectRoomIgnores(stage, [{ ...units[0], objectId: 12 }], [200]);
    expect(updateUserAction).toHaveBeenCalledWith(
        12,
        RoomObjectVariableEnum.FigureIsMuted,
        1,
    );
});
