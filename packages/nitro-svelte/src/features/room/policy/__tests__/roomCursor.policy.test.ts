import {
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
} from '@nitrodevco/nitro-api';
import type { ObjectTileCursorUpdateMessage } from '@nitrodevco/nitro-renderer';
import { RoomSpecialIds } from '@nitrodevco/nitro-renderer';
import { describe, expect, it } from 'vitest';

import { RoomPolicy } from '../RoomPolicy';
import { roomCursorPolicy } from '../roomCursor.policy';
import { fakeRoomObject, FakeRoomStage } from './FakeRoomStage';

const ROOM_OBJECT = fakeRoomObject(RoomSpecialIds.ROOM, 'room');

const makeStage = () => {
    const stage = new FakeRoomStage();
    const cursor = stage.addObject(
        RoomObjectCategoryEnum.Cursor,
        RoomSpecialIds.CURSOR,
    );

    return { stage, cursor };
};

const makePolicy = (stage: FakeRoomStage) =>
    new RoomPolicy(stage.asStage(), [roomCursorPolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });

const tileMove = (tileX: number, tileY: number) =>
    new RoomObjectTileMouseEvent(
        RoomObjectMouseEvent.MOUSE_MOVE,
        ROOM_OBJECT,
        1,
        tileX,
        tileY,
        0,
    );

const offTileMove = () =>
    new RoomObjectMouseEvent(RoomObjectMouseEvent.MOUSE_MOVE, ROOM_OBJECT, 2);

describe('roomCursorPolicy', () => {
    it('moves the tile cursor onto the hovered tile and hides it off the floor', () => {
        const { stage, cursor } = makeStage();

        makePolicy(stage);

        stage.fire('object-mouse', tileMove(3, 9));

        const shown = cursor.applied[0] as ObjectTileCursorUpdateMessage;

        expect(shown.visible).toBe(true);
        expect(shown.location).toMatchObject({ x: 3, y: 9 });

        // the room reported a hit that is not a tile: a wall, or past the floor
        stage.fire('object-mouse', offTileMove());

        const hidden = cursor.applied[1] as ObjectTileCursorUpdateMessage;

        expect(hidden.visible).toBe(false);
        expect(hidden.location).toBeUndefined();
    });

    it('dispose() leaves zero bus listeners and hands the cursor back', () => {
        const { stage, cursor } = makeStage();
        const policy = makePolicy(stage);

        expect(stage.roomBusListeners).toBe(1);

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);
        expect(stage.frameListeners).toBe(0);
        expect(stage.cursor).toBe('auto');

        stage.fire('object-mouse', tileMove(3, 9));

        expect(cursor.applied.length).toBe(0);
    });
});
