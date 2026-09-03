import {
    AvatarActionStateType,
    RoomObjectCategoryEnum,
    RoomObjectUserTypeName,
    RoomObjectVariableEnum,
    SlideAvatarMoveType,
    Vector3d,
    WiredMovementKind,
} from '@nitrodevco/nitro-api';
import type { IWiredMovement } from '@nitrodevco/nitro-packets';
import {
    SlideObjectBundleMessage,
    WiredMovementsMessage,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';

import { listen } from '#base/core/net/listen.svelte';

import { room } from '../room.state.svelte';

/*
 * Rollers and wired movement â€” the two packets that move furniture and avatars together,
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

const wiredSource = (move: IWiredMovement): Vector3d =>
    new Vector3d(move.sourceX, move.sourceY, move.sourceZ);

const wiredTarget = (move: IWiredMovement): Vector3d =>
    new Vector3d(move.targetX, move.targetY, move.targetZ);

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

/**
 * Whether a wired-moved avatar leaves its seat. Every wired move is a slide — the D-W4
 * row states no move type — so this is the figure's own answer and nothing else.
 */
const canStandUp = (stage: RoomStage, objectId: number): boolean => {
    const handle = stage.objects.get(RoomObjectCategoryEnum.Unit, objectId);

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

    /*
     * One uniform row per moved subject (D-W4), tagged by kind: the tween, the easing
     * curve and the wall grid are all the renderer's, so nothing here does arithmetic
     * beyond turning an eighth of a turn into degrees.
     */
    listen(WiredMovementsMessage, data => {
        const floorMoves = data.moves.filter(
            move => move.kind === WiredMovementKind.FloorItem,
        );
        const wallMoves = data.moves.filter(
            move => move.kind === WiredMovementKind.WallItem,
        );

        if (floorMoves.length || wallMoves.length) {
            room.withFurniData(stage => {
                for (const move of floorMoves) {
                    stage.update.wiredMoveFloorItem(
                        move.objectId,
                        wiredSource(move),
                        wiredTarget(move),
                        facing(move.bodyRotation),
                        move.durationMs,
                    );
                }

                for (const move of wallMoves) {
                    // the row carries the wall cell alone — a wall position is two
                    // coordinates on this wire, so the sub-cell offset is zero
                    stage.update.wiredMoveWallItem(
                        move.objectId,
                        move.sourceX,
                        move.sourceY,
                        0,
                        0,
                        move.targetX,
                        move.targetY,
                        0,
                        0,
                        false,
                        move.durationMs,
                    );
                }
            });
        }

        const stage = room.stage;

        if (!stage) return;

        for (const move of data.moves) {
            switch (move.kind) {
                case WiredMovementKind.Avatar:
                    stage.update.wiredMoveUser(
                        move.objectId,
                        wiredSource(move),
                        wiredTarget(move),
                        canStandUp(stage, move.objectId),
                        facing(move.bodyRotation),
                        (move.headRotation % DIRECTIONS) * DEGREES_PER_DIRECTION,
                        move.durationMs,
                    );
                    break;
                case WiredMovementKind.Direction:
                    stage.update.updateUserDirection(
                        move.objectId,
                        move.bodyRotation,
                        move.headRotation,
                    );
                    break;
            }
        }
    });
};
