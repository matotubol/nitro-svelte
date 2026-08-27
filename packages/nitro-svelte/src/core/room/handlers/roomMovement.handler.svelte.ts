import {
    AvatarActionStateType,
    RoomObjectCategoryEnum,
    RoomObjectUserTypeName,
    RoomObjectVariableEnum,
    SlideAvatarMoveType,
    Vector3d,
} from '@nitrodevco/nitro-api';
import type { IWiredUserMove } from '@nitrodevco/nitro-packets';
import {
    SlideObjectBundleMessage,
    WiredMovementsMessage,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';

import { listen } from '#base/core/net/listen.svelte';

import { room } from '../room.state.svelte';

/*
 * Rollers and wired movement — the two packets that move furniture and avatars together,
 * which is why neither family's handler owns them. Source and target go to the engine
 * as-is: the tween is the renderer's, and this package does no iso math.
 */

/** A roller plays its animation by being pushed through both of its states. */
const ROLLER_STATE_START = 1;
const ROLLER_STATE_END = 2;

const DIRECTIONS = 8;
const DEGREES_PER_DIRECTION = 45;

const facing = (direction: number): Vector3d =>
    new Vector3d((direction % DIRECTIONS) * DEGREES_PER_DIRECTION);

/**
 * Where a rolled avatar is left standing: a walker keeps walking, anything the roller
 * merely carried settles out of its walk cycle.
 */
const settlePosture = (
    stage: RoomStage,
    objectId: number,
    moveType: SlideAvatarMoveType,
): void => {
    const handle = stage.objects.get(RoomObjectCategoryEnum.Unit, objectId);

    if (!handle || handle.type === RoomObjectUserTypeName.MonsterPlant) return;

    let posture: string = AvatarActionStateType.None;

    switch (moveType) {
        case SlideAvatarMoveType.Move:
            posture = AvatarActionStateType.Walk;
            break;
        case SlideAvatarMoveType.Slide: {
            const current = handle.getModelValue<string>(
                RoomObjectVariableEnum.FigurePosture,
            );

            posture =
                current === AvatarActionStateType.Walk
                    ? AvatarActionStateType.Stand
                    : (current ?? posture);
            break;
        }
    }

    stage.update.updateUserPosture(objectId, posture);
};

/** Only a walk can stand a seated avatar up; a slide leaves the sit or lay alone. */
const canStandUp = (stage: RoomStage, move: IWiredUserMove): boolean => {
    if (move.moveType !== SlideAvatarMoveType.Slide) return false;

    const handle = stage.objects.get(RoomObjectCategoryEnum.Unit, move.objectId);

    return (
        !!handle &&
        (handle.getModelValue<number>(RoomObjectVariableEnum.FigureCanStandUp) ?? 0) > 0
    );
};

export const roomMovementHandler = (): void => {
    listen(SlideObjectBundleMessage, data => {
        const source = (z: number): Vector3d => new Vector3d(data.fromX, data.fromY, z);
        const target = (z: number): Vector3d => new Vector3d(data.toX, data.toY, z);

        room.withFurniData(stage => {
            stage.update.updateFloorItem(
                data.rollerItemId,
                undefined,
                undefined,
                ROLLER_STATE_START,
            );
            stage.update.updateFloorItem(
                data.rollerItemId,
                undefined,
                undefined,
                ROLLER_STATE_END,
            );

            for (const height of data.heights) {
                stage.update.slideFloorItem(
                    height.objectId,
                    source(height.fromHeight),
                    target(height.toHeight),
                );
            }
        });

        // the rider is not furniture: deferring it would hold an avatar back a whole
        // furnidata download behind the item it is standing on
        const stage = room.stage;
        const avatar = data.avatar;

        if (!stage || !avatar) return;

        stage.update.slideUser(
            avatar.objectId,
            source(avatar.fromHeight),
            target(avatar.toHeight),
        );

        settlePosture(stage, avatar.objectId, avatar.moveType);
    });

    listen(WiredMovementsMessage, data => {
        room.withFurniData(stage => {
            for (const move of data.floorMoves) {
                stage.update.wiredMoveFloorItem(
                    move.objectId,
                    new Vector3d(move.sourceX, move.sourceY, move.sourceZ),
                    new Vector3d(move.targetX, move.targetY, move.targetZ),
                    facing(move.rotation),
                    move.animationTime,
                );
            }

            for (const move of data.wallMoves) {
                stage.update.wiredMoveWallItem(
                    move.objectId,
                    move.sourceX,
                    move.sourceY,
                    move.sourceOffsetX,
                    move.sourceOffsetY,
                    move.targetX,
                    move.targetY,
                    move.targetOffsetX,
                    move.targetOffsetY,
                    move.isDirectionRight,
                    move.animationTime,
                );
            }
        });

        const stage = room.stage;

        if (!stage) return;

        for (const move of data.userMoves) {
            stage.update.wiredMoveUser(
                move.objectId,
                new Vector3d(move.sourceX, move.sourceY, move.sourceZ),
                new Vector3d(move.targetX, move.targetY, move.targetZ),
                canStandUp(stage, move),
                facing(move.bodyRotation),
                (move.headRotation % DIRECTIONS) * DEGREES_PER_DIRECTION,
                move.animationTime,
            );
        }

        for (const turn of data.userDirections) {
            stage.update.updateUserDirection(
                turn.objectId,
                turn.bodyRotation,
                turn.headRotation,
            );
        }
    });
};
