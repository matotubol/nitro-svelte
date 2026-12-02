import { LegacyDataType, Vector3d } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { ObjectDataUpdateMessage, RoomObjectUpdateMessage } from '../../room/messages';
import { FurniturePushableLogic } from '../../room/object/logic/furniture/FurniturePushableLogic';
import { FakeRoomObject } from './FakeRoomObject';

const puck = (initialX = 0) => {
    const object = new FakeRoomObject();
    const logic = new FurniturePushableLogic();

    object.setLocation(new Vector3d(initialX, 0, 0));
    logic.setObject(object.asController());
    logic.update(100);

    // RoomStage delivers a full floor update as a location followed by its stuff data.
    const send = (x: number, state = 30) => {
        const data = new LegacyDataType();

        data.setString(String(state));
        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(x, 0, 0), new Vector3d()),
        );
        logic.processUpdateMessage(new ObjectDataUpdateMessage(state, data));
    };

    return { object, logic, send };
};

describe('pushable furniture positions', () => {
    it.each([
        [30, 150],
        [30, 159],
        [60, 150],
        [60, 159],
    ])(
        'interpolates adjacent positions at %i fps and %i ms per step',
        (fps, stepMs) => {
            const { object, logic, send } = puck();
            let sent = 0;
            let previous = 0;

            for (let frame = 0; frame < fps * 2; frame++) {
                const time = (frame * 1000) / fps;

                if (sent < 5 && time >= sent * stepMs) send(++sent);
                logic.update(100 + time);

                const x = object.location.x;

                if (previous > 0 && x < 5)
                    expect(x - previous).toBeGreaterThan(4 / fps);
                expect(x).toBeGreaterThanOrEqual(previous);
                expect(x - previous).toBeLessThan(9 / fps);
                previous = x;
            }

            expect(object.location.x).toBe(5);
            expect(object.state).toBe(0);
        },
    );

    it.each([1, 2, 3, 4])(
        'keeps team frame %i during travel at the encoded speed',
        frame => {
            const { object, logic, send } = puck();

            send(1, 30 + frame);
            logic.update(100);
            expect(object.state).toBe(frame);
            logic.update(200);
            expect(object.location.x).toBeCloseTo(0.6);
            expect(object.state).toBe(frame);
            logic.update(267);
            expect(object.location.x).toBe(1);
            expect(object.state).toBe(0);

            // A one-tile dribble takes a whole 500 ms for every team.
            send(2, 10 + frame);
            logic.update(300);
            logic.update(400);
            expect(object.location.x).toBeCloseTo(1.2);
            expect(object.state).toBe(frame);
            logic.update(800);
            expect(object.location.x).toBe(2);
            expect(object.state).toBe(0);
        },
    );

    it('preserves the rendered position on a duplicate and catches up to a skipped tile', () => {
        const { object, logic, send } = puck(1);

        send(0);
        logic.update(110);
        logic.update(160);
        expect(object.location.x).toBeCloseTo(0.7);

        send(0);
        expect(object.location.x).toBeCloseTo(0.7);

        // The server jumped from tile 0 to 2 while the display was only 1.3 tiles away.
        send(2);
        expect(object.location.x).toBeCloseTo(1.35);
    });

    it('reverses from its displayed position and snaps a distant correction', () => {
        const { object, logic, send } = puck();

        send(1);
        logic.update(110);
        logic.update(240);
        const beforeBounce = object.location.x;

        send(0);
        logic.update(250);
        expect(object.location.x).toBeCloseTo(0.84, 2);
        expect(object.location.x - beforeBounce).toBeLessThan(0.1);
        logic.update(330);
        expect(object.location.x).toBeLessThan(beforeBounce);
        logic.update(450);
        expect(object.location.x).toBe(0);

        send(4);
        logic.update(460);
        expect(object.location.x).toBe(4);
    });
});
