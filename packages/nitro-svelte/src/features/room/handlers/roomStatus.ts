import {
    AvatarActionStateType,
    AvatarFigurePartType,
    AvatarStatusKeyEnum,
} from '@nitrodevco/nitro-api';
import type { IRoomAvatarAction } from '@nitrodevco/nitro-packets';

/*
 * Decodes the flash avatar status actions from a UserUpdateMessage. Three quirks that
 * read like bugs but are the protocol: the posture is the LAST action regardless of
 * branch; 'sign'/'gst' suppress the default posture only when alone; 'swim' without
 * movement is Float.
 */

export type RoomUserPosture = {
    type: string;
    parameter: string;
};

export type RoomUserStatus = {
    /** '' clears the flat-control marker; a level string sets it */
    flatControl: string;
    sign: number | undefined;
    petGesture: string | undefined;
    posture: RoomUserPosture;
};

export const parseUserStatus = (
    actions: readonly IRoomAvatarAction[],
): RoomUserStatus => {
    const isAlone = actions.length === 1;

    let flatControl = '';
    let sign: number | undefined;
    let petGesture: string | undefined;

    let isMoving = false;
    let isSwimming = false;
    // whether any action claimed a posture of its own
    let hasExplicitPosture = false;
    // 'sign'/'gst' alone mean "keep whatever pose you had", not "stand up"
    let allowDefaultPosture = true;

    let lastKey: string = AvatarFigurePartType.Standard;
    let lastValue = '';

    for (const action of actions) {
        switch (action.key) {
            case AvatarStatusKeyEnum.FlatControl:
                flatControl = action.value;
                break;

            case AvatarStatusKeyEnum.Sign:
                if (isAlone) allowDefaultPosture = false;

                sign = parseInt(action.value, 10);
                break;

            case AvatarStatusKeyEnum.PetGesture:
                if (isAlone) allowDefaultPosture = false;

                petGesture = action.value;
                break;

            case AvatarStatusKeyEnum.Wave:
            case AvatarStatusKeyEnum.Move:
                isMoving = true;
                hasExplicitPosture = true;
                break;

            case AvatarStatusKeyEnum.Swim:
                isSwimming = true;
                hasExplicitPosture = true;
                break;

            case AvatarStatusKeyEnum.WorkFlag:
            case AvatarStatusKeyEnum.Trade:
                break;

            default:
                hasExplicitPosture = true;
                break;
        }

        lastKey = action.key;
        lastValue = action.value;
    }

    // treading water: swimming with no movement action is a float, not a 'swim' pose
    if (isSwimming && !isMoving) {
        return {
            flatControl,
            sign,
            petGesture,
            posture: { type: AvatarActionStateType.Float, parameter: lastValue },
        };
    }

    if (hasExplicitPosture) {
        return {
            flatControl,
            sign,
            petGesture,
            posture: { type: lastKey, parameter: lastValue },
        };
    }

    return {
        flatControl,
        sign,
        petGesture,
        posture: allowDefaultPosture
            ? { type: AvatarFigurePartType.Standard, parameter: '' }
            : { type: '', parameter: '' },
    };
};

/** A posture of '' means "leave the avatar's pose alone this tick". */
export const hasPosture = (posture: RoomUserPosture): boolean => posture.type !== '';
