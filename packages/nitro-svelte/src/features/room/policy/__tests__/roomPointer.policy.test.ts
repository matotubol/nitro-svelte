import type { IRoomSpriteMouseEvent } from '@nitrodevco/nitro-api';
import { MouseEventType } from '@nitrodevco/nitro-renderer';
import {
    RoomControllerLevelEnum,
    RoomObjectCategoryEnum,
    RoomObjectFurnitureActionEvent,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
} from '@nitrodevco/nitro-api';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { roomBuild } from '../../roomBuild.state.svelte';
import { room } from '../../room.state.svelte';
import { RoomPolicy } from '../RoomPolicy';
import { roomPointerPolicy } from '../roomPointer.policy';
import { fakeRoomObject, FakeRoomStage } from './FakeRoomStage';

const ROOM_OBJECT = fakeRoomObject(-1, 'room');

const makePolicy = (stage: FakeRoomStage) =>
    new RoomPolicy(stage.asStage(), [roomPointerPolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });

const tileClick = (tileX: number, tileY: number, eventId = 1) =>
    new RoomObjectTileMouseEvent(
        RoomObjectMouseEvent.CLICK,
        ROOM_OBJECT,
        eventId,
        tileX,
        tileY,
        0,
    );

const spriteEvent = (type: string, eventId: number): IRoomSpriteMouseEvent =>
    ({ type, eventId, spriteTag: '' }) as unknown as IRoomSpriteMouseEvent;

describe('roomPointerPolicy', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        room.setControllerLevel(RoomControllerLevelEnum.None);
    });

    it('turns a tile click into a walk at the tile the pointer hit', () => {
        const walkTo = vi.spyOn(room, 'walkTo').mockImplementation(() => undefined);
        const stage = new FakeRoomStage();

        makePolicy(stage);

        stage.fire('object-mouse', tileClick(4, 7));

        expect(walkTo).toHaveBeenCalledWith(4, 7);
    });

    it("runs an object's logic once per gesture, however many objects it reached", () => {
        const stage = new FakeRoomStage();
        const events: string[] = [];
        // one gesture, two objects under the pointer; both share the non-room bucket
        const front = {
            type: 'chair',
            mouseHandler: { mouseEvent: () => events.push('front') },
        };
        const back = {
            type: 'chair',
            mouseHandler: { mouseEvent: () => events.push('back') },
        };

        stage.setCategory('chair', RoomObjectCategoryEnum.Floor);
        makePolicy(stage);

        const event = spriteEvent(MouseEventType.MOUSE_CLICK, 42);

        stage.fire('canvas-mouse', { event, object: front as never });
        stage.fire('canvas-mouse', { event, object: back as never });

        expect(events).toEqual(['front']);

        // a new gesture is a new id, so the front object is live again
        stage.fire('canvas-mouse', {
            event: spriteEvent(MouseEventType.MOUSE_CLICK, 43),
            object: front as never,
        });

        expect(events).toEqual(['front', 'front']);
    });

    it('a second gesture still walks even inside the same frame: ids are per gesture', () => {
        const walkTo = vi.spyOn(room, 'walkTo').mockImplementation(() => undefined);
        const stage = new FakeRoomStage();

        makePolicy(stage);

        // the room object relays canvas hits into tile clicks, echoing the gesture id
        const roomTile = {
            type: 'room',
            mouseHandler: {
                mouseEvent: (event: IRoomSpriteMouseEvent) =>
                    stage.fire('object-mouse', tileClick(4, 7, event.eventId)),
            },
        };

        // one gesture delivered twice (stacked sprites): deduped to one walk
        stage.fire('canvas-mouse', {
            event: spriteEvent(MouseEventType.MOUSE_CLICK, 7),
            object: roomTile as never,
        });
        stage.fire('canvas-mouse', {
            event: spriteEvent(MouseEventType.MOUSE_CLICK, 7),
            object: roomTile as never,
        });

        expect(walkTo).toHaveBeenCalledTimes(1);

        // the next gesture carries the next id — same frame or not, it walks
        stage.fire('canvas-mouse', {
            event: spriteEvent(MouseEventType.MOUSE_CLICK, 8),
            object: roomTile as never,
        });

        expect(walkTo).toHaveBeenCalledTimes(2);
    });

    it('writes the canvas cursor only when the owner set empties or fills', () => {
        const stage = new FakeRoomStage();
        const writes: string[] = [];

        stage.setCategory('gate', RoomObjectCategoryEnum.Floor);
        room.setControllerLevel(RoomControllerLevelEnum.Guest);
        makePolicy(stage);

        Object.defineProperty(stage.canvas.style, 'cursor', {
            get: () => writes[writes.length - 1] ?? 'auto',
            set: (value: string) => writes.push(value),
        });

        const button = (id: number) =>
            new RoomObjectFurnitureActionEvent(
                RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
                fakeRoomObject(id, 'gate'),
            );
        const arrow = (id: number) =>
            new RoomObjectFurnitureActionEvent(
                RoomObjectFurnitureActionEvent.MOUSE_ARROW,
                fakeRoomObject(id, 'gate'),
            );

        stage.fire('object-furniture-action', button(1));
        stage.fire('object-furniture-action', button(2));
        stage.fire('object-furniture-action', arrow(1));

        // two owners in, one out: still owned, so still one write
        expect(writes).toEqual(['pointer']);

        stage.fire('object-furniture-action', arrow(2));

        expect(writes).toEqual(['pointer', 'auto']);
    });

    it('offers no furniture cursor to a player with no rights in the room', () => {
        const stage = new FakeRoomStage();

        stage.setCategory('gate', RoomObjectCategoryEnum.Floor);
        makePolicy(stage);

        stage.fire(
            'object-furniture-action',
            new RoomObjectFurnitureActionEvent(
                RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
                fakeRoomObject(1, 'gate'),
            ),
        );

        expect(stage.cursor).toBe('auto');
    });

    it('dispose() leaves zero bus listeners and hands the cursor back', () => {
        const walkTo = vi.spyOn(room, 'walkTo').mockImplementation(() => undefined);
        const stage = new FakeRoomStage();

        stage.setCategory('gate', RoomObjectCategoryEnum.Floor);
        room.setControllerLevel(RoomControllerLevelEnum.Guest);

        const policy = makePolicy(stage);

        expect(stage.roomBusListeners).toBeGreaterThan(0);

        stage.fire(
            'object-furniture-action',
            new RoomObjectFurnitureActionEvent(
                RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
                fakeRoomObject(1, 'gate'),
            ),
        );

        expect(stage.cursor).toBe('pointer');

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);
        expect(stage.frameListeners).toBe(0);
        expect(stage.cursor).toBe('auto');

        stage.fire('object-mouse', tileClick(4, 7));

        expect(walkTo).not.toHaveBeenCalled();
    });
});

it('uses the actual wall category for clicking and Ctrl pickup when a floor type shares its name', () => {
    const stage = new FakeRoomStage();
    stage.setCategory('window_basic', RoomObjectCategoryEnum.Floor);
    const wall = fakeRoomObject(7, 'window_basic');
    const original = stage.objects.categoryForObject;
    vi.spyOn(stage.objects, 'categoryForObject').mockImplementation(object =>
        object === wall ? RoomObjectCategoryEnum.Wall : original(object),
    );
    const click = vi.spyOn(room, 'clickFurni').mockImplementation(() => undefined);
    const pickup = vi
        .spyOn(roomBuild, 'requestPickup')
        .mockImplementation(() => undefined);
    const policy = makePolicy(stage);
    stage.fire(
        'object-mouse',
        new RoomObjectMouseEvent(RoomObjectMouseEvent.CLICK, wall, 11),
    );
    expect(click).toHaveBeenCalledWith(7, RoomObjectCategoryEnum.Wall);
    stage.fire(
        'object-mouse',
        new RoomObjectMouseEvent(RoomObjectMouseEvent.CLICK, wall, 12, false, true),
    );
    expect(pickup).toHaveBeenCalledWith(7, RoomObjectCategoryEnum.Wall);
    policy.dispose();
    vi.restoreAllMocks();
});
