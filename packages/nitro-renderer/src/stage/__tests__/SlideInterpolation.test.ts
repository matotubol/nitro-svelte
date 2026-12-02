import type { IVector3D } from '@nitrodevco/nitro-api';
import { Vector3d, WiredEasing } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import {
    ObjectAvatarUpdateMessage,
    ObjectMoveUpdateMessage,
    RoomObjectUpdateMessage,
} from '../../room/messages';
import { MovingObjectLogic } from '../../room/object/logic/MovingObjectLogic';
import { FakeRoomObject, makeFakeEventHandler } from './FakeRoomObject';

// the legacy MovingObjectLogic.update interpolation, verbatim. The ramp, the midpoint
// nudge, the end clamp and the commit are unchanged; only what the slide is anchored TO
// moved - see 'anchors a slide to the frame that draws it' below.
const legacySlide = (
    source: IVector3D,
    delta: IVector3D,
    time: number,
    anchorTime: number,
    interval: number,
): Vector3d => {
    let difference = time - anchorTime;

    if (difference === interval >> 1) difference++;
    if (difference > interval) difference = interval;

    const vector = new Vector3d();

    vector.assign(delta);
    vector.multiply(difference / interval);
    vector.add(source);

    return vector;
};

// ANCHOR is the first update after the message: the frame the slide is actually drawn on
const ANCHOR = 141;

const startSlide = (animationTime: number | undefined) => {
    const fake = new FakeRoomObject();
    const logic = new MovingObjectLogic();

    logic.eventHandler = makeFakeEventHandler().handler;
    logic.setObject(fake.asController());

    const source = new Vector3d(2, 3, 0);
    const target = new Vector3d(3, 3, 0.5);

    logic.update(100);
    logic.processUpdateMessage(
        new ObjectMoveUpdateMessage(source, target, undefined, true, animationTime),
    );

    fake.calls = [];

    return { fake, logic, source, target, anchorTime: ANCHOR };
};

describe('slide interpolation numeric parity', () => {
    it('matches the legacy math over the default 500ms interval, including the midpoint nudge', () => {
        const { fake, logic, source, target, anchorTime } = startSlide(undefined);
        const delta = Vector3d.dif(target, source);
        const interval = MovingObjectLogic.DEFAULT_UPDATE_INTERVAL;

        // 391 = anchor + interval/2 exercises the ==(interval>>1) nudge; 641 = anchor +
        // interval is the clamp/commit frame
        for (const time of [141, 182, 391, 500, 641]) {
            logic.update(time);

            const recorded = fake.calls[fake.calls.length - 1];

            expect(recorded.kind).toBe('setLocation');

            const expected = legacySlide(source, delta, time, anchorTime, interval);
            const actual = recorded.args[0] as Vector3d;

            expect(actual.x).toBe(expected.x);
            expect(actual.y).toBe(expected.y);
            expect(actual.z).toBe(expected.z);
        }

        // the slide committed at the interval end: no further location writes
        fake.calls = [];
        logic.update(800);

        expect(fake.kinds()).toEqual([]);
        expect(fake.location.x).toBe(target.x);
        expect(fake.location.z).toBe(target.z);
    });

    it('lifts a skateboard jump above the glide and lands exactly on the rail', () => {
        const { fake, logic, source, target } = startSlide(500);
        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(source, target, undefined, false, 500, false, WiredEasing.Linear, 0.5),
        );
        logic.update(ANCHOR);
        expect(fake.location.z).toBe(source.z);
        logic.update(ANCHOR + 250);
        expect(fake.location.z).toBeCloseTo(0.75, 2);
        logic.update(ANCHOR + 500);
        expect(fake.location.z).toBe(target.z);
        expect(fake.location.x).toBe(target.x);
    });

    it('honors an explicit animation time', () => {
        const { fake, logic, source, target, anchorTime } = startSlide(300);
        const delta = Vector3d.dif(target, source);

        // 291 = anchor + 300/2 (nudge), 441 = anchor + 300 (clamp/commit)
        for (const time of [141, 200, 291, 440, 441]) {
            logic.update(time);

            const expected = legacySlide(source, delta, time, anchorTime, 300);
            const actual = fake.calls[fake.calls.length - 1].args[0] as Vector3d;

            expect(actual.x).toBe(expected.x);
            expect(actual.z).toBe(expected.z);
        }
    });

    it('anchors a slide to the frame that draws it, not the frame before its message', () => {
        const { fake, logic, source } = startSlide(undefined);

        logic.update(141);

        // anchoring at the previous frame (100) started the slide already 41ms deep
        expect((fake.calls[fake.calls.length - 1].args[0] as Vector3d).x).toBe(
            source.x,
        );
    });
});

// The easing curve a wired move asks for, over the same interpolation a walk uses.
describe('wired easing curves', () => {
    const slideWith = (easing: WiredEasing) => {
        const fake = new FakeRoomObject();
        const logic = new MovingObjectLogic();

        logic.eventHandler = makeFakeEventHandler().handler;
        logic.setObject(fake.asController());

        logic.update(100);
        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(0, 0, 0),
                new Vector3d(1, 0, 0),
                undefined,
                true,
                400,
                false,
                easing,
            ),
        );

        return { fake, logic };
    };

    const xAt = (easing: WiredEasing, time: number): number => {
        const { fake, logic } = slideWith(easing);

        logic.update(ANCHOR);
        logic.update(time);

        return fake.location.x;
    };

    it('leaves a linear slide exactly where it always was', () => {
        expect(xAt(WiredEasing.Linear, ANCHOR + 100)).toBeCloseTo(0.25, 6);
        expect(xAt(WiredEasing.Linear, ANCHOR + 300)).toBeCloseTo(0.75, 6);
    });

    it('eases a smooth slide in and out, symmetrically about its middle', () => {
        const early = xAt(WiredEasing.Smooth, ANCHOR + 100);
        const late = xAt(WiredEasing.Smooth, ANCHOR + 300);

        expect(early).toBeLessThan(0.25);
        expect(late).toBeGreaterThan(0.75);
        expect(early + late).toBeCloseTo(1, 6);
    });

    it('carries a bounce past its target once and settles back onto it', () => {
        expect(xAt(WiredEasing.Bounce, ANCHOR + 340)).toBeGreaterThan(1);
    });

    it('lands every curve on the target at the end of the interval', () => {
        for (const easing of [
            WiredEasing.Linear,
            WiredEasing.Smooth,
            WiredEasing.Bounce,
        ]) {
            const { fake, logic } = slideWith(easing);

            logic.update(ANCHOR);
            logic.update(ANCHOR + 400);

            expect(fake.location.x).toBe(1);
        }
    });
});

// A walk is a chain of slides: each server status update names the tile just reached and
// the next one. The join between two slides is where the legacy anchor double-stepped.
describe('multi-tile walk continuity', () => {
    const walk = (frameMs: number, serverPeriod: number, tiles: number) => {
        const fake = new FakeRoomObject();
        const logic = new MovingObjectLogic();

        logic.eventHandler = makeFakeEventHandler().handler;
        logic.setObject(fake.asController());

        const steps: number[] = [];
        let previousX = 0;
        let sent = 0;

        for (let time = 0; time <= serverPeriod * tiles; time += frameMs) {
            while (sent < tiles && sent * serverPeriod <= time) {
                const from = new Vector3d(sent, 0, 0);
                const to = new Vector3d(sent + 1, 0, 0);

                logic.processUpdateMessage(
                    new ObjectMoveUpdateMessage(from, to, undefined, true, NaN),
                );
                sent++;
            }

            logic.update(time);

            steps.push(fake.location.x - previousX);
            previousX = fake.location.x;
        }

        return steps.slice(1);
    };

    it('holds one constant step per frame across every tile boundary', () => {
        const frameMs = 16;
        const ideal = frameMs / MovingObjectLogic.DEFAULT_UPDATE_INTERVAL;
        const steps = walk(frameMs, MovingObjectLogic.DEFAULT_UPDATE_INTERVAL, 6);

        // every frame advances by one frame's worth: no stalled frame, no double step.
        // The tolerance is the 1ms granularity of the integer frame times only.
        for (const step of steps) {
            expect(step).toBeGreaterThan(ideal * 0.9);
            expect(step).toBeLessThan(ideal * 1.1);
        }
    });

    it('lands exactly on each tile as the walk crosses it', () => {
        const period = MovingObjectLogic.DEFAULT_UPDATE_INTERVAL;
        // 20ms frames divide the 500ms server period, so a frame lands on each boundary
        const frameMs = 20;
        const fake = new FakeRoomObject();
        const logic = new MovingObjectLogic();

        logic.eventHandler = makeFakeEventHandler().handler;
        logic.setObject(fake.asController());

        const landings: number[] = [];
        let sent = 0;

        for (let time = 0; time <= period * 4; time += frameMs) {
            while (sent < 4 && sent * period <= time) {
                const from = new Vector3d(sent, 0, 0);
                const to = new Vector3d(sent + 1, 0, 0);

                logic.processUpdateMessage(
                    new ObjectMoveUpdateMessage(from, to, undefined, true, NaN),
                );
                sent++;
            }

            logic.update(time);

            // the frame a tile is reached on must sit on the tile, not past it
            if (time % period === 0) landings.push(fake.location.x);
        }

        expect(landings).toEqual([0, 1, 2, 3, 4]);
    });
});

// A slide that replaces one still in flight, and an absolute position that names where a
// slide already ends: the two joins a chain of server rows can put in front of the client.
describe('replacing and settling a slide in flight', () => {
    const sliding = (easing: WiredEasing = WiredEasing.Linear) => {
        const fake = new FakeRoomObject();
        const logic = new MovingObjectLogic();

        logic.eventHandler = makeFakeEventHandler().handler;
        logic.setObject(fake.asController());

        logic.update(100);
        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(0, 0, 0),
                new Vector3d(1, 0, 0),
                undefined,
                true,
                400,
                false,
                easing,
            ),
        );
        logic.update(ANCHOR);

        return { fake, logic };
    };

    it('continues a replacement that arrives early from where the old slide is drawn', () => {
        const { fake, logic } = sliding();

        // half-way through the first slide the next row says 1 -> 2; the object is at 0.5
        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(1, 0, 0),
                new Vector3d(2, 0, 0),
                undefined,
                true,
                400,
            ),
        );
        logic.update(ANCHOR + 200);

        expect(fake.location.x).toBeCloseTo(0.5, 6);

        // and it travels the remaining 1.5 tiles over the new slide's own 400ms, landing on 2
        logic.update(ANCHOR + 300);

        expect(fake.location.x).toBeCloseTo(0.875, 6);

        logic.update(ANCHOR + 600);

        expect(fake.location.x).toBe(2);
    });

    it('starts a replacement that arrives on time from the tile, exactly as before', () => {
        const { fake, logic } = sliding();

        logic.update(ANCHOR + 400);
        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(1, 0, 0),
                new Vector3d(2, 0, 0),
                undefined,
                true,
                400,
            ),
        );
        logic.update(ANCHOR + 416);

        expect(fake.location.x).toBe(1);
    });

    it('reads the drawn point along the old curve, not along a straight line', () => {
        const { fake, logic } = sliding(WiredEasing.Smooth);

        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(1, 0, 0),
                new Vector3d(2, 0, 0),
                undefined,
                true,
                400,
            ),
        );
        // a quarter through a smooth slide sits well short of a quarter of the way
        logic.update(ANCHOR + 100);

        expect(fake.location.x).toBeGreaterThan(0);
        expect(fake.location.x).toBeLessThan(0.25);
    });

    it('lets a slide finish when an absolute position names its end', () => {
        const { fake, logic } = sliding();

        logic.update(ANCHOR + 200);
        // the settle the server sends: the end, pixel-rounded a hair off in z
        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(1, 0, 0.01), undefined),
        );
        logic.update(ANCHOR + 300);

        expect(fake.location.x).toBeCloseTo(0.75, 6);

        logic.update(ANCHOR + 400);

        expect(fake.location.x).toBe(1);
    });

    it('lets an avatar keep gliding when a stand names the tile it is gliding onto', () => {
        const { fake, logic } = sliding();

        logic.update(ANCHOR + 200);
        logic.processUpdateMessage(
            new ObjectAvatarUpdateMessage(
                new Vector3d(1, 0, 0),
                undefined,
                undefined,
                0,
                false,
                0,
            ),
        );
        logic.update(ANCHOR + 300);

        expect(fake.location.x).toBeCloseTo(0.75, 6);
    });

    it('still rebases and cancels the slide for an absolute position somewhere else', () => {
        const { fake, logic } = sliding();

        logic.update(ANCHOR + 200);
        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(5, 5, 0), undefined),
        );
        fake.calls = [];
        logic.update(ANCHOR + 300);

        expect(fake.kinds()).toEqual([]);
        expect(fake.location.x).toBe(5);
        expect(fake.location.y).toBe(5);
    });

    it('still takes a real slide that starts where the old one ends', () => {
        const { fake, logic } = sliding();

        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(1, 0, 0),
                new Vector3d(1, 3, 0),
                undefined,
                true,
                400,
            ),
        );
        logic.update(ANCHOR + 200);
        logic.update(ANCHOR + 300);

        // the replacement started from the drawn 0.5 and is a quarter of the way to (1, 3)
        expect(fake.location.x).toBeCloseTo(0.625, 6);
        expect(fake.location.y).toBeCloseTo(0.75, 6);
    });
});
