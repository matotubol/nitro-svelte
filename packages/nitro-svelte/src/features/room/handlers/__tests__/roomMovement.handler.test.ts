import type { IMessageDataWrapper, IVector3D } from '@nitrodevco/nitro-api';
import {
    AvatarActionStateType,
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    RoomObjectCategoryEnum,
    RoomObjectVariableEnum,
    SlideAvatarMoveType,
    WiredEasing,
    WiredMovementKind,
} from '@nitrodevco/nitro-api';
import {
    IncomingHeader,
    SlideObjectBundleMessage,
    WiredMovementsMessage,
} from '@nitrodevco/nitro-packets';
import type { RoomStage } from '@nitrodevco/nitro-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { room } from '../../room.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import { roomMovementHandler } from '../roomMovement.handler.svelte';
import { packetBus } from './packetBus';

vi.mock('#base/runtime/net/listen.svelte', async () => {
    const { packetBus: bus } = await import('./packetBus');

    return {
        listen: (packet: unknown, handler: (data: object) => void) =>
            bus.register(packet, handler),
    };
});

/*
 * The wire, byte for byte, as turbo-cloud's SlideObjectBundleMessageComposerSerializer
 * writes it — heights are decimal strings, and the avatar block is present only when a
 * unit rode the roller.
 */
type SlideRider = {
    moveType: SlideAvatarMoveType;
    objectId: number;
    fromHeight: number;
    toHeight: number;
};

const slideFrame = (body: {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    heights: { objectId: number; fromHeight: number; toHeight: number }[];
    rollerItemId: number;
    avatar?: SlideRider;
}): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(body.fromX);
    writer.writeInt(body.fromY);
    writer.writeInt(body.toX);
    writer.writeInt(body.toY);
    writer.writeInt(body.heights.length);

    for (const height of body.heights) {
        writer.writeInt(height.objectId);
        writer.writeString(String(height.fromHeight), true);
        writer.writeString(String(height.toHeight), true);
    }

    writer.writeInt(body.rollerItemId);

    if (body.avatar) {
        writer.writeInt(body.avatar.moveType);
        writer.writeInt(body.avatar.objectId);
        writer.writeString(String(body.avatar.fromHeight), true);
        writer.writeString(String(body.avatar.toHeight), true);
    }

    return new EvaWireDataWrapper(
        IncomingHeader.SlideObjectBundleMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

/*
 * One WiredMovements row, byte for byte as turbo-cloud's WiredMovementSerializer writes
 * it (D-W4): a fixed-width row whatever moved, with altitudes in centi-units.
 */
const CENTI = 100;

const wiredFrame = (
    rows: {
        kind: WiredMovementKind;
        objectId: number;
        sourceX: number;
        sourceY: number;
        sourceZ: number;
        targetX: number;
        targetY: number;
        targetZ: number;
        durationMs: number;
        easing: WiredEasing;
        bodyRotation: number;
        headRotation: number;
    }[],
): IMessageDataWrapper => {
    const writer = new BinaryWriter();

    writer.writeInt(rows.length);

    for (const row of rows) {
        writer.writeByte(row.kind);
        writer.writeInt(row.objectId);
        writer.writeInt(row.sourceX);
        writer.writeInt(row.sourceY);
        writer.writeInt(Math.round(row.sourceZ * CENTI));
        writer.writeInt(row.targetX);
        writer.writeInt(row.targetY);
        writer.writeInt(Math.round(row.targetZ * CENTI));
        writer.writeInt(row.durationMs);
        writer.writeByte(row.easing);
        writer.writeByte(row.bodyRotation);
        writer.writeByte(row.headRotation);
        // the reserved anchor pair, unused in v1
        writer.writeInt(0);
        writer.writeInt(0);
    }

    return new EvaWireDataWrapper(
        IncomingHeader.WiredMovementsMessage,
        new BinaryReader(writer.getBuffer()),
    );
};

const engineCalls: { kind: string; args: unknown[] }[] = [];

const record =
    (kind: string) =>
    (...args: unknown[]): boolean => {
        engineCalls.push({ kind, args });

        return true;
    };

const at = (location: unknown): IVector3D => location as IVector3D;

const RIDER_ID = 42;
const CRATE_ID = 7;
const ROLLER_ID = 3;

const fakeStage = {
    dispose: () => undefined,
    update: {
        updateFloorItem: record('updateFloorItem'),
        slideFloorItem: record('slideFloorItem'),
        slideUser: record('slideUser'),
        updateUserPosture: record('updateUserPosture'),
        wiredMoveUser: record('wiredMoveUser'),
        wiredMoveFloorItem: record('wiredMoveFloorItem'),
        updateUserDirection: record('updateUserDirection'),
    },
    objects: {
        get: (category: RoomObjectCategoryEnum, objectId: number) => {
            engineCalls.push({ kind: 'objects.get', args: [category, objectId] });

            if (category !== RoomObjectCategoryEnum.Unit || objectId !== RIDER_ID)
                return undefined;

            return {
                type: 'user',
                getModelValue: (key: string) =>
                    key === RoomObjectVariableEnum.FigurePosture
                        ? AvatarActionStateType.Walk
                        : 1,
            };
        },
    },
} as unknown as RoomStage;

const callsOf = (kind: string): unknown[][] =>
    engineCalls.filter(call => call.kind === kind).map(call => call.args);

beforeEach(() => {
    packetBus.reset();
    engineCalls.length = 0;

    furniData.isReady = true;
    room.stage = fakeStage;

    roomMovementHandler();
});

afterEach(() => {
    roomScope.reset();
    furniData.isReady = false;
});

describe('room movement handler', () => {
    it('slides the furniture on a roller and the avatar riding it', () => {
        packetBus.deliver(
            SlideObjectBundleMessage,
            slideFrame({
                fromX: 4,
                fromY: 5,
                toX: 4,
                toY: 6,
                heights: [{ objectId: CRATE_ID, fromHeight: 1.5, toHeight: 1.25 }],
                rollerItemId: ROLLER_ID,
                avatar: {
                    moveType: SlideAvatarMoveType.Slide,
                    objectId: RIDER_ID,
                    fromHeight: 1.5,
                    toHeight: 1.25,
                },
            }),
        );

        const [crate] = callsOf('slideFloorItem');

        expect(crate[0]).toBe(CRATE_ID);
        expect(at(crate[1])).toMatchObject({ x: 4, y: 5, z: 1.5 });
        expect(at(crate[2])).toMatchObject({ x: 4, y: 6, z: 1.25 });

        const [rider] = callsOf('slideUser');

        expect(rider[0]).toBe(RIDER_ID);
        expect(at(rider[1])).toMatchObject({ x: 4, y: 5, z: 1.5 });
        expect(at(rider[2])).toMatchObject({ x: 4, y: 6, z: 1.25 });

        // the roller animates by being pushed through both of its states
        expect(callsOf('updateFloorItem')).toEqual([
            [ROLLER_ID, undefined, undefined, 1],
            [ROLLER_ID, undefined, undefined, 2],
        ]);

        // a carried walker settles out of its walk cycle where the roller left it
        expect(callsOf('updateUserPosture')).toEqual([
            [RIDER_ID, AvatarActionStateType.Stand],
        ]);
        // looked up by (category, objectId), never held across the packet
        expect(engineCalls).toContainEqual({
            kind: 'objects.get',
            args: [RoomObjectCategoryEnum.Unit, RIDER_ID],
        });
    });

    it('holds the furniture half of a slide until furnidata lands, but not the avatar', () => {
        furniData.isReady = false;

        packetBus.deliver(
            SlideObjectBundleMessage,
            slideFrame({
                fromX: 4,
                fromY: 5,
                toX: 4,
                toY: 6,
                heights: [{ objectId: CRATE_ID, fromHeight: 1.5, toHeight: 1.25 }],
                rollerItemId: ROLLER_ID,
                avatar: {
                    moveType: SlideAvatarMoveType.Slide,
                    objectId: RIDER_ID,
                    fromHeight: 1.5,
                    toHeight: 1.25,
                },
            }),
        );

        expect(callsOf('slideFloorItem')).toHaveLength(0);
        expect(callsOf('slideUser')).toHaveLength(1);

        room.flushPendingFurniture();

        expect(callsOf('slideFloorItem')).toHaveLength(1);
    });

    it('turns a wired avatar row into one engine slide with the rotations in degrees', () => {
        packetBus.deliver(
            WiredMovementsMessage,
            wiredFrame([
                {
                    kind: WiredMovementKind.Avatar,
                    objectId: RIDER_ID,
                    sourceX: 1,
                    sourceY: 2,
                    sourceZ: 0,
                    targetX: 3,
                    targetY: 4,
                    targetZ: 0.5,
                    durationMs: 500,
                    easing: WiredEasing.Smooth,
                    bodyRotation: 2,
                    headRotation: 3,
                },
            ]),
        );

        const [move] = callsOf('wiredMoveUser');

        expect(move[0]).toBe(RIDER_ID);
        expect(at(move[1])).toMatchObject({ x: 1, y: 2, z: 0 });
        expect(at(move[2])).toMatchObject({ x: 3, y: 4, z: 0.5 });
        expect(move[3]).toBe(true); // FigureCanStandUp on the handle
        expect(at(move[4])).toMatchObject({ x: 90 });
        expect(move[5]).toBe(135); // 3 % 8 * 45
        expect(move[6]).toBe(500);
        expect(move[7]).toBe(WiredEasing.Smooth);
    });

    it('routes the row kinds of one packet to their engine calls and carries the easing', () => {
        packetBus.deliver(
            WiredMovementsMessage,
            wiredFrame([
                {
                    kind: WiredMovementKind.FloorItem,
                    objectId: CRATE_ID,
                    sourceX: 1,
                    sourceY: 1,
                    sourceZ: 1.25,
                    targetX: 2,
                    targetY: 1,
                    targetZ: 0.5,
                    durationMs: 400,
                    easing: WiredEasing.Bounce,
                    bodyRotation: 4,
                    headRotation: 4,
                },
                {
                    kind: WiredMovementKind.Direction,
                    objectId: RIDER_ID,
                    sourceX: 0,
                    sourceY: 0,
                    sourceZ: 0,
                    targetX: 0,
                    targetY: 0,
                    targetZ: 0,
                    durationMs: 0,
                    easing: WiredEasing.Linear,
                    bodyRotation: 2,
                    headRotation: 6,
                },
            ]),
        );

        room.flushPendingFurniture();

        const [floor] = callsOf('wiredMoveFloorItem');

        expect(floor[0]).toBe(CRATE_ID);
        // centi-units off the wire, tiles into the engine
        expect(at(floor[1])).toMatchObject({ x: 1, y: 1, z: 1.25 });
        expect(at(floor[2])).toMatchObject({ x: 2, y: 1, z: 0.5 });
        expect(floor[4]).toBe(400);
        expect(floor[5]).toBe(WiredEasing.Bounce);

        expect(callsOf('updateUserDirection')).toEqual([[RIDER_ID, 2, 6]]);
    });

    it('goes quiet once its subscriptions are released', () => {
        expect(packetBus.openSubscriptions).toBeGreaterThan(0);

        packetBus.releaseAll();

        expect(packetBus.openSubscriptions).toBe(0);

        packetBus.deliver(
            SlideObjectBundleMessage,
            slideFrame({
                fromX: 4,
                fromY: 5,
                toX: 4,
                toY: 6,
                heights: [{ objectId: CRATE_ID, fromHeight: 1.5, toHeight: 1.25 }],
                rollerItemId: ROLLER_ID,
            }),
        );

        expect(engineCalls).toHaveLength(0);
    });
});
