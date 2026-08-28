import type { IRoomEventHandler, IRoomObject, IRoomObjectEvent, IRoomObjectSprite, IRoomSpriteMouseEvent } from '@nitrodevco/nitro-api';
import { MouseEventType, RoomObjectCategoryEnum, RoomObjectFurnitureActionEvent } from '@nitrodevco/nitro-api';
import type { Container, Sprite } from 'pixi.js';
import { BufferImageSource, Container as PixiContainer, Rectangle, Sprite as PixiSprite, Texture as PixiTexture, TextureSource } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IsoProjection } from '../coords/IsoProjection';
import { AlphaHitmapCache } from '../gpu/AlphaHitmapCache';
import { AvatarHitmaskRegistry } from '../interaction/AvatarHitmask';
import { CoordResolver } from '../interaction/CoordResolver';
import { Picker } from '../interaction/Picker';
import { setHitRef } from '../scene/HitRef';
import type { ObjectNode } from '../scene/ObjectNode';
import type { RoomCamera } from '../room/RoomCamera';
import { RoomEventBus } from '../room/RoomEventBus';
import type { SceneRoot } from '../scene/SceneRoot';

const NO_MODS = { alt: false, ctrl: false, shift: false };

const makeObject = (id: number, instanceId: number, type = 'furni'): IRoomObject =>
    ({ id, instanceId, type } as unknown as IRoomObject);

const makeRecord = (overrides: Partial<IRoomObjectSprite> = {}): IRoomObjectSprite =>
    ({
        tag: '',
        alphaTolerance: 0,
        offsetX: 0,
        offsetY: 0,
        skipMouseHandling: false,
        clickHandling: false,
        updateCounter: 0,
        ...overrides,
    } as unknown as IRoomObjectSprite);

const makeNode = (object: IRoomObject, category: number, screenX: number, screenY: number, records: IRoomObjectSprite[]): ObjectNode =>
    ({
        owner: { object, category },
        screenX,
        screenY,
        hitRecord: (slot: number) => records[slot] ?? null,
    } as unknown as ObjectNode);

const makeSprite = (node: ObjectNode, slot: number, width: number, height: number, source: unknown = {}, texture?: unknown): Container => {
    const sprite = {
        visible: true,
        scale: { x: 1, y: 1 },
        texture: texture ?? { width, height, source, frame: { x: 0, y: 0 }, trim: null },
    } as unknown as Sprite;

    setHitRef(sprite as unknown as Container, { kind: 'object', node, slot });

    return sprite as unknown as Container;
};

const makeHarness = (childrenOrThunk: Container[] | (() => Container[]), avatarMasks?: AvatarHitmaskRegistry, frameStamp?: () => number) => {
    const layerChildren = typeof childrenOrThunk === 'function' ? childrenOrThunk : () => childrenOrThunk;
    const events = new RoomEventBus();
    const canvasCalls: { event: IRoomSpriteMouseEvent; object: IRoomObject }[] = [];
    const objectCalls: IRoomObjectEvent[] = [];
    const panCalls: { x: number; y: number }[] = [];
    const eventHandler = {
        handleRoomObjectEvent: (event: IRoomObjectEvent) => objectCalls.push(event),
        handleRoomCanvasMouseEvent: (event: IRoomSpriteMouseEvent, object: IRoomObject) => canvasCalls.push({ event, object }),
        setRoomObjectEventHandler: () => undefined,
        setRoomCanvasMouseHandler: () => undefined,
        eventDispatcher: null as never,
    } as IRoomEventHandler;
    const roomObject = makeObject(-1, 999_999, 'room');
    const picker = new Picker({
        roomId: 1,
        scene: { cameraOffsetX: 0, cameraOffsetY: 0, viewport: new Rectangle(0, 0, 800, 600) } as unknown as SceneRoot,
        events,
        eventHandler,
        camera: { panBy: (x: number, y: number) => panCalls.push({ x, y }) } as unknown as RoomCamera,
        hitmaps: new AlphaHitmapCache(() => null),
        avatarMasks,
        resolver: new CoordResolver(() => IsoProjection.createSceneProjection(64), () => []),
        getRoomObject: () => roomObject,
        layerChildren,
        frameStamp,
    });

    return { picker, events, canvasCalls, objectCalls, panCalls, roomObject };
};

describe('Picker', () => {
    it('walks front-to-back: the last layer child wins the top hit, both objects get events', () => {
        const back = makeObject(1, 101);
        const front = makeObject(2, 102);
        // array order = render order (back first); reverse walk starts at front
        const children = [
            makeSprite(makeNode(back, 10, 0, 0, [makeRecord({ tag: 'back' })]), 0, 50, 50),
            makeSprite(makeNode(front, 10, 0, 0, [makeRecord({ tag: 'front' })]), 0, 50, 50),
        ];
        const { picker, events, canvasCalls } = makeHarness(children);

        let pointerObjectId = -99;

        events.on('pointer', payload => {
            pointerObjectId = payload.object?.id ?? -1;
        });

        picker.dispatch(MouseEventType.MOUSE_CLICK, 10, 10, false, false, false, false);

        expect(canvasCalls.length).toBe(2);
        expect(canvasCalls[0].object).toBe(front);
        expect(canvasCalls[1].object).toBe(back);
        expect(pointerObjectId).toBe(2);
    });

    it('AABB-rejects and synthesizes the room-object event on no hit', () => {
        const object = makeObject(1, 101);
        const children = [makeSprite(makeNode(object, 10, 100, 100, [makeRecord()]), 0, 20, 20)];
        const { picker, canvasCalls, objectCalls, roomObject } = makeHarness(children);

        picker.dispatch(MouseEventType.MOUSE_CLICK, 10, 10, false, false, false, false);

        expect(canvasCalls.length).toBe(0);
        expect(objectCalls.length).toBe(1);
        expect(objectCalls[0].object).toBe(roomObject);
    });

    it('skips MATCH_NOTHING sprites entirely', () => {
        const object = makeObject(1, 101);
        const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ alphaTolerance: 256 })]), 0, 50, 50)];
        const { picker, canvasCalls, objectCalls } = makeHarness(children);

        picker.dispatch(MouseEventType.MOUSE_CLICK, 10, 10, false, false, false, false);

        expect(canvasCalls.length).toBe(0);
        expect(objectCalls.length).toBe(1);
    });

    it('consults the alpha mask for tolerance < 256, AABB stands while pending', async () => {
        const object = makeObject(1, 101);
        // physical 2x1: transparent px0, opaque px1
        const data = new Uint8Array(8);

        data[7] = 255;

        const source = { pixelWidth: 2, pixelHeight: 1, width: 2, height: 1, resolution: 1, destroyed: false, data };
        const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ alphaTolerance: 128 })]), 0, 2, 1, source)];
        const { picker, canvasCalls } = makeHarness(children);

        // mask pending: AABB result stands (hit)
        picker.dispatch(MouseEventType.MOUSE_DOWN, 0, 0, false, false, false, true);

        expect(canvasCalls.length).toBe(1);

        await new Promise(resolve => setTimeout(resolve, 30));
        canvasCalls.length = 0;

        const downs = () => canvasCalls.filter(call => call.event.type === MouseEventType.MOUSE_DOWN).length;

        // mask ready: transparent pixel misses (only a ROLL_OUT flows), opaque pixel hits
        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_DOWN, 0, 0, false, false, false, true);
        expect(downs()).toBe(0);

        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_DOWN, 1, 0, false, false, false, true);
        expect(downs()).toBe(1);
    });

    it('flipped sprites mirror the alpha mask texel-exactly', async () => {
        const object = makeObject(1, 101);
        // texture 2x1: texel 0 opaque, texel 1 transparent; flipped it spans x in [8,10)
        const data = new Uint8Array(8);

        data[3] = 255;

        const source = { pixelWidth: 2, pixelHeight: 1, width: 2, height: 1, resolution: 1, destroyed: false, data };
        const node = makeNode(object, 10, 10, 0, [makeRecord({ alphaTolerance: 128 })]);
        const sprite = makeSprite(node, 0, 2, 1, source);

        (sprite as unknown as Sprite).scale = { x: -1, y: 1 } as Sprite['scale'];

        const { picker, canvasCalls } = makeHarness([sprite]);
        const downs = () => canvasCalls.filter(call => call.event.type === MouseEventType.MOUSE_DOWN).length;

        // pending: AABB stands inside the flipped span
        picker.dispatch(MouseEventType.MOUSE_DOWN, 9, 0, false, false, false, true);
        expect(downs()).toBe(1);

        await new Promise(resolve => setTimeout(resolve, 30));
        canvasCalls.length = 0;

        // texture texel 0 (opaque) renders at screen x=9; texel 1 (transparent) at x=8
        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_DOWN, 9, 0, false, false, false, true);
        expect(downs()).toBe(1);

        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_DOWN, 8, 0, false, false, false, true);
        expect(downs()).toBe(1);

        // the anchor column itself is OUTSIDE a flipped sprite (edge off-by-one fixed)
        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_DOWN, 10, 0, false, false, false, true);
        expect(downs()).toBe(1);
    });

    it('avatar: composed pose mask hits the body, the empty AABB corner falls through to what is behind', async () => {
        const registry = new AvatarHitmaskRegistry();
        const avatarObject = makeObject(7, 701, 'user');
        const furniObject = makeObject(3, 301, 'furni');

        // composed avatar target: 8x8 with one 4x4 opaque body part at (2,2)
        const avatarTexture = new PixiTexture({ source: new TextureSource({ width: 8, height: 8 }) });
        const bodyBytes = new Uint8Array(4 * 4 * 4);

        for (let i = 3; i < bodyBytes.length; i += 4) bodyBytes[i] = 255;

        const wrap = new PixiContainer();

        wrap.position.set(2, 2);
        wrap.addChild(new PixiSprite(new PixiTexture({ source: new BufferImageSource({ resource: bodyBytes, width: 4, height: 4 }) })));

        const root = new PixiContainer();

        root.addChild(wrap);
        registry.capture(root, avatarTexture);

        // furni behind (AABB tolerance 0) under the whole avatar box; avatar on top
        const furniData = new Uint8Array(8 * 8 * 4);
        const furniNode = makeNode(furniObject, RoomObjectCategoryEnum.Floor, 0, 0, [makeRecord({ tag: 'behind' })]);
        const avatarNode = makeNode(avatarObject, RoomObjectCategoryEnum.Unit, 0, 0, [makeRecord({ tag: 'avatar', alphaTolerance: 128 })]);
        const children = [
            makeSprite(furniNode, 0, 8, 8, { pixelWidth: 8, pixelHeight: 8, resolution: 1, destroyed: false, data: furniData }),
            makeSprite(avatarNode, 0, 8, 8, undefined, avatarTexture),
        ];
        const { picker, canvasCalls } = makeHarness(children, registry);
        const clicked = () => canvasCalls.filter(call => call.event.type === MouseEventType.MOUSE_CLICK).map(call => call.object);

        // mask still composing: the part-rect fallback already rejects the empty corner
        picker.dispatch(MouseEventType.MOUSE_CLICK, 0, 0, false, false, false, false);
        expect(clicked()).toEqual([furniObject]);

        canvasCalls.length = 0;
        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_CLICK, 3, 3, false, false, false, false);
        expect(clicked()[0]).toBe(avatarObject);

        await new Promise(resolve => setTimeout(resolve, 40));
        await new Promise(resolve => setTimeout(resolve, 40));

        // composed mask: body pixels hit the avatar, the corner falls through (the bug)
        canvasCalls.length = 0;
        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_CLICK, 5, 5, false, false, false, false);
        expect(clicked()[0]).toBe(avatarObject);

        canvasCalls.length = 0;
        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_CLICK, 0, 0, false, false, false, false);
        expect(clicked()).toEqual([furniObject]);
    });

    it('throttles repeat mouse moves inside one frame, resumes after onFrame', () => {
        const object = makeObject(1, 101);
        const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 50, 50)];
        const { picker, canvasCalls } = makeHarness(children);

        picker.dispatch(MouseEventType.MOUSE_MOVE, 5, 5, false, false, false, false);
        picker.dispatch(MouseEventType.MOUSE_MOVE, 6, 6, false, false, false, false);

        expect(canvasCalls.length).toBe(1);

        picker.onFrame();
        picker.dispatch(MouseEventType.MOUSE_MOVE, 7, 7, false, false, false, false);

        expect(canvasCalls.length).toBe(2);
    });

    describe('hover-end contract', () => {
        it('re-tests a stationary pointer on frame-stamp change: a leaving object rolls out and releases the cursor', () => {
            let stamp = 1;
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ tag: 'a' })]), 0, 50, 50)];
            const { picker, canvasCalls, objectCalls } = makeHarness(children, undefined, () => stamp);

            picker.pointerMove(5, 5, NO_MODS);
            expect(canvasCalls.some(call => call.event.type === MouseEventType.ROLL_OVER)).toBe(true);

            canvasCalls.length = 0;
            objectCalls.length = 0;

            // object leaves the scene; the pointer never moves again
            children.length = 0;
            stamp = 2;
            picker.onFrame();

            const rollOut = canvasCalls.find(call => call.event.type === MouseEventType.ROLL_OUT);

            expect(rollOut?.object).toBe(object);
            // no mouseHandler on the gone object: the picker releases the cursor directly
            expect(objectCalls.some(event => event.type === RoomObjectFurnitureActionEvent.MOUSE_ARROW)).toBe(true);
        });

        it('an unchanged frame stamp does not re-test a stationary pointer', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ tag: 'a' })]), 0, 50, 50)];
            const { picker, canvasCalls } = makeHarness(children, undefined, () => 1);

            picker.pointerMove(5, 5, NO_MODS);
            picker.onFrame();

            canvasCalls.length = 0;
            picker.onFrame();
            picker.onFrame();

            expect(canvasCalls.length).toBe(0);
        });

        it('pointer leaving the canvas rolls out every hovered object', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ tag: 'a' })]), 0, 50, 50)];
            const { picker, canvasCalls } = makeHarness(children);

            picker.pointerMove(5, 5, NO_MODS);
            canvasCalls.length = 0;

            picker.pointerLeave();

            const rollOut = canvasCalls.find(call => call.event.type === MouseEventType.ROLL_OUT);

            expect(rollOut?.object).toBe(object);
        });

        it('a frame-throttled trailing move is re-tested next frame: no sticky hover', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ tag: 'a' })]), 0, 50, 50)];
            const { picker, canvasCalls } = makeHarness(children);

            picker.pointerMove(5, 5, NO_MODS);
            // the frame throttle eats the gesture's last move, which left the object
            picker.pointerMove(200, 200, NO_MODS);

            canvasCalls.length = 0;
            picker.onFrame();

            expect(canvasCalls.some(call => call.event.type === MouseEventType.ROLL_OUT)).toBe(true);
        });

        it('an object arriving under a stationary pointer still rolls over', () => {
            let stamp = 1;
            const object = makeObject(1, 101);
            const children: Container[] = [];
            const { picker, canvasCalls } = makeHarness(children, undefined, () => stamp);

            picker.pointerMove(5, 5, NO_MODS);
            canvasCalls.length = 0;

            children.push(makeSprite(makeNode(object, 10, 0, 0, [makeRecord({ tag: 'a' })]), 0, 50, 50));
            stamp = 2;
            picker.onFrame();

            expect(canvasCalls.some(call => call.event.type === MouseEventType.ROLL_OVER)).toBe(true);
        });
    });

    describe('drag and click timing', () => {
        beforeEach(() => {
            vi.useFakeTimers();
            vi.setSystemTime(1_000_000);
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('pans past the 15px threshold and suppresses the click', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker, canvasCalls, panCalls } = makeHarness(children);

            picker.pointerMove(100, 100, NO_MODS);
            picker.onFrame();
            picker.pointerDown(100, 100, NO_MODS);
            picker.onFrame();
            // threshold-crossing move: marks the drag, pans nothing yet
            picker.pointerMove(120, 100, NO_MODS);
            expect(panCalls.length).toBe(0);

            picker.onFrame();
            picker.pointerMove(140, 100, NO_MODS);
            expect(panCalls).toEqual([{ x: 20, y: 0 }]);

            canvasCalls.length = 0;
            picker.onFrame();
            picker.pointerUp(140, 100, NO_MODS);

            // MOUSE_UP flows, the synthesized CLICK is drag-suppressed
            const types = canvasCalls.map(call => call.event.type);

            expect(types).toContain(MouseEventType.MOUSE_UP);
            expect(types).not.toContain(MouseEventType.MOUSE_CLICK);
        });

        it('drag moves past the threshold never reach picking', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker, canvasCalls } = makeHarness(children);

            picker.pointerMove(100, 100, NO_MODS);
            picker.onFrame();
            picker.pointerDown(100, 100, NO_MODS);
            picker.onFrame();
            picker.pointerMove(120, 100, NO_MODS);

            canvasCalls.length = 0;
            picker.onFrame();
            picker.pointerMove(150, 100, NO_MODS);

            expect(canvasCalls.length).toBe(0);
        });

        it('two clicks within 300ms without movement produce a DOUBLE_CLICK', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker, canvasCalls } = makeHarness(children);

            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            vi.setSystemTime(1_000_100);
            picker.onFrame();
            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            const types = canvasCalls.map(call => call.event.type);

            expect(types).toContain(MouseEventType.DOUBLE_CLICK);
        });

        it('two rapid clicks inside one frame are distinct gestures with distinct ids', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker, canvasCalls } = makeHarness(children);

            // no onFrame between them: a slow frame in a crowded room spans both clicks
            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            vi.setSystemTime(1_000_400); // past the pair window: two singles
            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            const clicks = canvasCalls.filter(call => call.event.type === MouseEventType.MOUSE_CLICK);

            expect(clicks).toHaveLength(2);
            expect(clicks[0].event.eventId).not.toBe(clicks[1].event.eventId);
        });

        it('the second click of a double-click still clicks, then double-clicks', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker, canvasCalls } = makeHarness(children);

            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            vi.setSystemTime(1_000_100);
            picker.onFrame();
            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            const types = canvasCalls.map(call => call.event.type);

            // rapid clicking loses no click: both walk-producing CLICKs are delivered…
            expect(types.filter(type => type === MouseEventType.MOUSE_CLICK)).toHaveLength(2);
            // …and the pair's DOUBLE_CLICK follows its own click
            expect(types.indexOf(MouseEventType.DOUBLE_CLICK)).toBeGreaterThan(types.lastIndexOf(MouseEventType.MOUSE_CLICK));
        });

        it('a pointer-up burst hits the sprite list once; a new gesture walks again', () => {
            let walks = 0;
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker } = makeHarness(() => {
                walks++;

                return children;
            });

            // UP + CLICK share one walk
            picker.pointerUp(10, 10, NO_MODS);
            expect(walks).toBe(1);

            // second up inside the pair window: UP + CLICK + DOUBLE_CLICK, still one walk
            vi.setSystemTime(1_000_100);
            picker.pointerUp(10, 10, NO_MODS);
            expect(walks).toBe(2);
        });

        it('slow clicks stay single clicks', () => {
            const object = makeObject(1, 101);
            const children = [makeSprite(makeNode(object, 10, 0, 0, [makeRecord()]), 0, 500, 500)];
            const { picker, canvasCalls } = makeHarness(children);

            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            vi.setSystemTime(1_000_500);
            picker.onFrame();
            picker.pointerDown(10, 10, NO_MODS);
            picker.pointerUp(10, 10, NO_MODS);

            const types = canvasCalls.map(call => call.event.type);

            expect(types).not.toContain(MouseEventType.DOUBLE_CLICK);
            expect(types.filter(type => type === MouseEventType.MOUSE_CLICK).length).toBe(2);
        });
    });
});
