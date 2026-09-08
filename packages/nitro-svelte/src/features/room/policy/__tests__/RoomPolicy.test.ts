import { RoomObjectMouseEvent } from '@nitrodevco/nitro-api';
import { RoomSpecialIds } from '@nitrodevco/nitro-renderer';
import { describe, expect, it } from 'vitest';

import type { RoomPolicyModule } from '../RoomPolicy';
import { RoomPolicy } from '../RoomPolicy';
import { fakeRoomObject, FakeRoomStage } from './FakeRoomStage';

const MOVE = new RoomObjectMouseEvent(
    RoomObjectMouseEvent.MOUSE_MOVE,
    fakeRoomObject(RoomSpecialIds.ROOM, 'room'),
    1,
);

const subscribing: RoomPolicyModule = ctx => {
    ctx.on('object-mouse', () => {});
    ctx.onFrame(() => {});
    ctx.setCursor('pointer');
};

const failing: RoomPolicyModule = ctx => {
    ctx.on('object-removed', () => {});
    ctx.onFrame(() => {});

    throw new Error('module failed');
};

const build = (stage: FakeRoomStage, modules: readonly RoomPolicyModule[]) =>
    new RoomPolicy(stage.asStage(), modules, {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });

describe('RoomPolicy', () => {
    it('keeps what a successful build registered, and releases it on dispose()', () => {
        const stage = new FakeRoomStage();
        const reached: string[] = [];
        const recording: RoomPolicyModule = ctx => {
            ctx.on('object-mouse', () => reached.push('bus'));
            ctx.onFrame(() => reached.push('frame'));
            ctx.setCursor('pointer');
        };

        const policy = build(stage, [recording]);

        // the mirror of the throw path below: a build that returns keeps every
        // registration, or the room is live with nothing listening
        expect(stage.roomBusListeners).toBe(1);
        expect(stage.frameListeners).toBe(1);
        expect(stage.cursor).toBe('pointer');

        stage.fire('object-mouse', MOVE);
        stage.frame();

        expect(reached).toEqual(['bus', 'frame']);

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);
        expect(stage.frameListeners).toBe(0);
        expect(stage.cursor).toBe('auto');

        stage.fire('object-mouse', MOVE);
        stage.frame();

        // the stage bus outlives the room: a frame after dispose must reach nothing
        expect(reached).toEqual(['bus', 'frame']);
    });

    it('releases every registration and hands the cursor back when a module throws', () => {
        const stage = new FakeRoomStage();

        expect(() => build(stage, [subscribing, failing])).toThrow('module failed');

        expect(stage.roomBusListeners).toBe(0);
        expect(stage.frameListeners).toBe(0);
        expect(stage.cursor).toBe('auto');
    });

    it('runs the releases modules put on the disposer, and never reaches the modules after the failure', () => {
        const stage = new FakeRoomStage();
        const released: string[] = [];
        const undoing: RoomPolicyModule = ctx => {
            ctx.disposer.add(() => released.push('undone'));
        };
        const unreached: RoomPolicyModule = () => released.push('unreached');

        expect(() => build(stage, [undoing, failing, unreached])).toThrow(
            'module failed',
        );

        expect(released).toEqual(['undone']);
    });
});
