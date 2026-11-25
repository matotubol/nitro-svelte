import {
    AvatarGenderType,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import type { IVector3D } from '@nitrodevco/nitro-api';
import type { IRoomAvatar } from '@nitrodevco/nitro-packets';
import {
    AvatarEffectMessage,
    CarryObjectMessage,
    DanceMessage,
    ExpressionMessage,
    SleepMessage,
    UseObjectMessage,
    UserChangeMessage,
    UserRemoveMessage,
    UsersMessage,
    UserTypingMessage,
    UserUpdateMessage,
    YouArePlayingGameMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';
import { user } from '#base/features/user/api';

import { room } from '../room.state.svelte';
import type { RoomUnit } from '../roomUnits.state.svelte';
import { roomUnits } from '../roomUnits.state.svelte';
import { hasPosture, parseUserStatus } from './roomStatus';

/*
 * Avatars, bots and pets. Positions, postures and actions go straight to the renderer,
 * never into rune state (CONTRIBUTION.md, Lifetime and ownership); identity is what the engine cannot hold
 * onto, so the entry/change/remove packets fill roomUnits on the way past.
 */

// legacy clients divided height by the room z-scale; the engine pins it to 1
const unitLocation = (x: number, y: number, z: number, height: number): IVector3D =>
    new Vector3d(x, y, z + height);

/*
 * The parser widens each avatar shape into IRoomAvatar, so gender is present at runtime
 * for the User and RentableBot rows and absent for pets and plain bots — absent reads
 * as undefined. Read structurally rather than cast to IRoomAvatarUser: only this one
 * field is wanted.
 */
const genderOf = (avatar: IRoomAvatar): AvatarGenderType | undefined => {
    const gender = (avatar as IRoomAvatar & { gender?: string }).gender?.toUpperCase();

    return gender ? (gender as AvatarGenderType) : undefined;
};

const toRoomUnit = (avatar: IRoomAvatar): RoomUnit => ({
    objectId: avatar.objectId,
    webId: avatar.webId,
    name: avatar.name,
    motto: avatar.motto,
    figure: avatar.figure,
    gender: genderOf(avatar) ?? AvatarGenderType.Unisex,
    userType: avatar.avatarType,
    activityPoints: (avatar as IRoomAvatar & { activityPoints?: number })
        .activityPoints,
    ownerName:
        'ownerName' in avatar && typeof avatar.ownerName === 'string'
            ? avatar.ownerName
            : undefined,
});

export const roomUsersHandler = (): void => {
    listen(UsersMessage, data => {
        // recorded unconditionally: the entry burst can beat the room object into
        // existence, and a dropped name never comes back
        roomUnits.addUnits(data.avatars.map(toRoomUnit));

        const own = data.avatars.find(avatar => avatar.webId === user.userId);

        if (own) roomUnits.setOwnObjectId(own.objectId);

        const stage = room.stage;

        if (!stage) return;

        for (const avatar of data.avatars) {
            stage.update.addUser(
                avatar.objectId,
                new Vector3d(avatar.x, avatar.y, avatar.z),
                new Vector3d(avatar.bodyRotation),
                avatar.bodyRotation,
                avatar.avatarType,
                avatar.figure,
                genderOf(avatar),
            );

            if (avatar.webId === user.userId)
                stage.update.updateUserOwn(avatar.objectId);
        }
    });

    listen(UserUpdateMessage, data => {
        const stage = room.stage;

        for (const update of data.updates) {
            const status = parseUserStatus(update.actions);
            const level = Number(status.flatControl);
            roomUnits.setControllerLevel(
                update.objectId,
                Number.isSafeInteger(level) && level >= 0 ? level : 0,
            );
            if (!stage) continue;

            stage.update.updateUser(
                update.objectId,
                unitLocation(
                    update.sourceX,
                    update.sourceY,
                    update.sourceZ,
                    update.height,
                ),
                update.didMove
                    ? new Vector3d(update.targetX, update.targetY, update.targetZ)
                    : undefined,
                update.canStandUp,
                update.height,
                new Vector3d(update.bodyRotation),
                update.headRotation,
            );

            // always written, including the '' clear: flat control is sticky on the
            // room object, so a tick that stops reporting it has to say so
            stage.update.updateUserFlatControl(update.objectId, status.flatControl);

            if (status.sign !== undefined && !Number.isNaN(status.sign)) {
                stage.update.updateUserAction(
                    update.objectId,
                    RoomObjectVariableEnum.FigureSign,
                    status.sign,
                );
            }

            if (status.petGesture !== undefined)
                stage.update.updateUserPetGesture(update.objectId, status.petGesture);

            if (hasPosture(status.posture)) {
                stage.update.updateUserPosture(
                    update.objectId,
                    status.posture.type,
                    status.posture.parameter,
                );
            }
        }
        roomUnits.notifyAvatarStateChanged();
    });

    listen(UserChangeMessage, data => {
        const objectId = data.objectId === -1 ? roomUnits.ownObjectId : data.objectId;
        if (objectId === undefined) return;
        roomUnits.changeUnit(
            objectId,
            data.figure,
            data.gender,
            data.customInfo,
            data.achievementScore,
        );

        room.stage?.update.updateUserFigure(objectId, data.figure, data.gender);
    });

    listen(UserRemoveMessage, data => {
        roomUnits.removeUnit(data.objectId);

        room.stage?.update.removeUser(data.objectId);
    });

    // ---- one-shot avatar actions ----

    listen(DanceMessage, data => {
        room.stage?.update.updateUserAction(
            data.objectId,
            RoomObjectVariableEnum.FigureDance,
            data.danceStyle,
        );
        roomUnits.notifyAvatarStateChanged();
    });

    listen(ExpressionMessage, data => {
        room.stage?.update.updateUserAction(
            data.objectId,
            RoomObjectVariableEnum.FigureExpression,
            data.expressionType,
        );
    });

    listen(SleepMessage, data => {
        room.stage?.update.updateUserAction(
            data.objectId,
            RoomObjectVariableEnum.FigureSleep,
            data.isSleeping ? 1 : 0,
        );
    });

    listen(UserTypingMessage, data => {
        room.stage?.update.updateUserAction(
            data.objectId,
            RoomObjectVariableEnum.FigureIsTyping,
            data.isTyping ? 1 : 0,
        );
    });

    listen(CarryObjectMessage, data => {
        roomUnits.setCarryItem(data.objectId, data.itemType);
        room.stage?.update.updateUserAction(
            data.objectId,
            RoomObjectVariableEnum.FigureCarryObject,
            data.itemType,
        );
    });

    listen(UseObjectMessage, data => {
        room.stage?.update.updateUserAction(
            data.objectId,
            RoomObjectVariableEnum.FigureUseObject,
            data.itemType,
        );
    });

    listen(AvatarEffectMessage, data => {
        roomUnits.setEffect(data.objectId, data.effectId);
        room.stage?.update.updateUserEffect(
            data.objectId,
            data.effectId,
            data.delayMilliseconds,
        );
    });

    // no objectId on the wire — the server only ever says this about you, so the game
    // marker goes on whichever unit the entry burst named as ours
    listen(YouArePlayingGameMessage, data => {
        const objectId = roomUnits.ownObjectId;

        if (objectId === undefined) return;

        room.stage?.update.updateUserAction(
            objectId,
            RoomObjectVariableEnum.IsPlayingGame,
            data.isPlaying ? 1 : 0,
        );
    });
};
