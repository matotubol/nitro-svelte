import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
import type {
    RoomEventName,
    RoomEventPayloads,
    RoomStage,
} from '@nitrodevco/nitro-renderer';
import { afterEach, describe, expect, it } from 'vitest';

import type { RoomPolicyContext } from '../RoomPolicy';

import { roomCameraFollow, roomCameraPolicy } from '../roomCamera.policy';

const NO_MODS = { alt: false, ctrl: false, shift: false };

type Vec = { x: number; y: number; z: number };
type Viewport = { width: number; height: number };

/*
 * Stands in for both RoomPolicy and the RoomStage it wraps: `dispose()` releases
 * exactly what the module registered through the ctx, which is what the leak
 * contract actually asserts about a policy module.
 */
const makeHarness = () => {
    const roomListeners = new Map<RoomEventName, Set<(payload: never) => void>>();
    const frameListeners = new Set<() => void>();
    const releases: (() => void)[] = [];

    const zoomCalls: { direction: 'in' | 'out'; x: number; y: number }[] = [];
    const centerCalls: Vec[] = [];
    const panCalls: { x: number; y: number }[] = [];
    // one entry per objects.get — a retained handle would leave this flat
    const lookups: { category: number; objectId: number }[] = [];

    let viewport: Viewport | undefined = { width: 800, height: 600 };
    let target: Vec | undefined = { x: 5, y: 6, z: 0 };
    let screenPoint = { x: 400, y: 300 };
    let followedLocation: Vec | undefined = undefined;

    const stage = {
        disposed: false,
        camera: {
            get viewport() {
                return viewport;
            },
            get target() {
                return target;
            },
            zoomIn: (x: number, y: number) => zoomCalls.push({ direction: 'in', x, y }),
            zoomOut: (x: number, y: number) =>
                zoomCalls.push({ direction: 'out', x, y }),
            centerOnTile: (x: number, y: number, z: number) =>
                centerCalls.push({ x, y, z }),
            tileToScreen: () => screenPoint,
            panBy: (x: number, y: number) => panCalls.push({ x, y }),
        },
        objects: {
            get: (category: RoomObjectCategoryEnum, objectId: number) => {
                lookups.push({ category, objectId });

                return followedLocation ? { location: followedLocation } : undefined;
            },
        },
    };

    const ctx: RoomPolicyContext = {
        stage: stage as unknown as RoomStage,
        on: (name, cb) => {
            let set = roomListeners.get(name);

            if (!set) {
                set = new Set();

                roomListeners.set(name, set);
            }

            const listener = cb as (payload: never) => void;
            const owner = set;

            owner.add(listener);
            releases.push(() => owner.delete(listener));
        },
        onFrame: cb => {
            frameListeners.add(cb);
            releases.push(() => frameListeners.delete(cb));
        },
        // M2 touches neither the canvas cursor nor anything outside the two seams above
        setCursor: () => undefined,
        disposer: {} as unknown as RoomPolicyContext['disposer'],
    };

    return {
        ctx,
        stage,
        zoomCalls,
        centerCalls,
        panCalls,
        lookups,
        setViewport: (value: Viewport | undefined) => {
            viewport = value;
        },
        setTarget: (value: Vec | undefined) => {
            target = value;
        },
        setScreenPoint: (value: { x: number; y: number }) => {
            screenPoint = value;
        },
        setFollowedLocation: (value: Vec | undefined) => {
            followedLocation = value;
        },
        emit: <K extends RoomEventName>(name: K, payload: RoomEventPayloads[K]) => {
            for (const cb of roomListeners.get(name) ?? [])
                (cb as (payload: RoomEventPayloads[K]) => void)(payload);
        },
        frame: () => {
            for (const cb of frameListeners) cb();
        },
        dispose: () => {
            for (const release of releases) release();

            releases.length = 0;
        },
        listenerCount: () =>
            [...roomListeners.values()].reduce((total, set) => total + set.size, 0) +
            frameListeners.size,
    };
};

const wheel = (deltaY: number, x: number, y: number): RoomEventPayloads['wheel'] => ({
    deltaY,
    screen: { x, y },
    modifiers: NO_MODS,
});

describe('roomCameraPolicy', () => {
    afterEach(() => roomCameraFollow.stop());

    it('zooms about the pointer, in on wheel up and out on wheel down', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);

        harness.emit('wheel', wheel(-120, 220, 140));
        harness.emit('wheel', wheel(120, 640, 480));

        expect(harness.zoomCalls).toEqual([
            { direction: 'in', x: 220, y: 140 },
            { direction: 'out', x: 640, y: 480 },
        ]);
    });

    it('ignores a zero deltaY, which react read as a zoom-out', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);

        harness.emit('wheel', wheel(0, 100, 100));

        expect(harness.zoomCalls.length).toBe(0);
    });

    it('re-centres the auto-centred tile only when the viewport changes', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);

        // first frame latches the size the room was built at
        harness.frame();
        harness.frame();

        expect(harness.centerCalls).toEqual([{ x: 5, y: 6, z: 0 }]);

        harness.setViewport({ width: 1024, height: 768 });
        harness.frame();

        expect(harness.centerCalls.length).toBe(2);
    });

    it('leaves a manually panned camera alone across a resize', () => {
        const harness = makeHarness();

        // setOffset clears the target; the player's framing is the player's
        harness.setTarget(undefined);

        roomCameraPolicy(harness.ctx);
        harness.frame();
        harness.setViewport({ width: 1024, height: 768 });
        harness.frame();

        expect(harness.centerCalls.length).toBe(0);
    });

    it('glides toward a followed object once it leaves the dead zone', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);
        // latch 800x600: dead zone is x 100..700, y 150..480
        harness.frame();

        roomCameraFollow.follow(RoomObjectCategoryEnum.Unit, 42);
        harness.setFollowedLocation({ x: 3, y: 4, z: 0 });

        harness.frame();

        expect(harness.panCalls.length).toBe(0);

        harness.setScreenPoint({ x: 60, y: 300 });
        harness.frame();

        expect(harness.panCalls).toEqual([{ x: (400 - 60) * 0.15, y: 0 }]);
    });

    it('looks the followed handle up every frame instead of retaining it', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);
        harness.frame();

        roomCameraFollow.follow(RoomObjectCategoryEnum.Unit, 42);
        harness.setFollowedLocation({ x: 3, y: 4, z: 0 });

        harness.frame();
        harness.frame();

        expect(harness.lookups).toEqual([
            { category: RoomObjectCategoryEnum.Unit, objectId: 42 },
            { category: RoomObjectCategoryEnum.Unit, objectId: 42 },
        ]);

        // the object left the room: the next lookup misses and the glide stops
        harness.setFollowedLocation(undefined);
        harness.setScreenPoint({ x: 60, y: 300 });
        harness.frame();

        expect(harness.panCalls.length).toBe(0);
    });

    it("does not inherit the previous visit's follow target", () => {
        roomCameraFollow.follow(RoomObjectCategoryEnum.Unit, 42);

        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);
        harness.frame();
        harness.setScreenPoint({ x: 60, y: 300 });
        harness.frame();

        expect(harness.lookups.length).toBe(0);
        expect(harness.panCalls.length).toBe(0);
    });

    it('goes quiet once the stage is disposed', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);
        harness.stage.disposed = true;
        harness.frame();

        expect(harness.centerCalls.length).toBe(0);
    });

    it('dispose() leaves zero listeners', () => {
        const harness = makeHarness();

        roomCameraPolicy(harness.ctx);

        // one room-bus 'wheel' + one stage-bus 'frame'
        expect(harness.listenerCount()).toBe(2);

        harness.dispose();

        expect(harness.listenerCount()).toBe(0);

        harness.emit('wheel', wheel(-120, 220, 140));
        harness.frame();

        expect(harness.zoomCalls.length).toBe(0);
        expect(harness.centerCalls.length).toBe(0);
    });
});
