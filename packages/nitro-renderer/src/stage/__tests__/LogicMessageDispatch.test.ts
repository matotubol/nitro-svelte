import { RoomObjectVariableEnum, Vector3d } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import {
    ObjectAvatarPostureUpdateMessage,
    ObjectAvatarUpdateMessage,
    ObjectDataUpdateMessage,
    ObjectMoveUpdateMessage,
    ObjectRoomUpdateMessage,
    ObjectTileCursorUpdateMessage,
    ObjectVisibilityUpdateMessage,
    RoomObjectUpdateMessage,
} from '../../room/messages';
import { AvatarLogic } from '../../room/object/logic/AvatarLogic';
import { FurnitureCrackableLogic } from '../../room/object/logic/furniture/FurnitureCrackableLogic';
import { FurnitureLogic } from '../../room/object/logic/furniture/FurnitureLogic';
import { RoomLogic } from '../../room/object/logic/RoomLogic';
import { RoomObjectLogicBase } from '../../room/object/logic/RoomObjectLogicBase';
import { SelectionArrowLogic } from '../../room/object/logic/SelectionArrowLogic';
import { TileCursorLogic } from '../../room/object/logic/TileCursorLogic';
import { registerMessageStage } from '../../room/object/logic/UpdateMessageDispatch';
import { FakeRoomObject, makeFakeEventHandler } from './FakeRoomObject';

const attach = <L extends RoomObjectLogicBase>(logic: L, fake: FakeRoomObject): L => {
    logic.eventHandler = makeFakeEventHandler().handler;
    logic.setObject(fake.asController());

    return logic;
};

describe('logic message dispatch pipeline', () => {
    it('runs stages most-derived first and descends through next(), like the super chain', () => {
        const order: string[] = [];

        class ProbeA extends RoomObjectLogicBase {}
        class ProbeB extends ProbeA {}
        // no stage of its own — mirrors the frozen furniture subclasses
        class ProbeC extends ProbeB {}

        registerMessageStage(ProbeA, (logic, message, next) => {
            order.push('A:pre');
            next(message);
            order.push('A:post');
        });
        registerMessageStage(ProbeB, (logic, message, next) => {
            order.push('B:pre');
            next(message);
            order.push('B:post');
        });

        const fake = new FakeRoomObject();
        const logic = attach(new ProbeC(), fake);

        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(1, 2, 0), undefined),
        );

        // base stage (location apply) runs innermost, between A:pre and A:post
        expect(order).toEqual(['B:pre', 'A:pre', 'A:post', 'B:post']);
        expect(fake.kinds()).toEqual(['setLocation']);
    });

    it('furniture move message reproduces the legacy setDirection/setLocation/setDirection order', () => {
        const fake = new FakeRoomObject();

        fake.location = new Vector3d(1, 1, 0);

        const logic = attach(new FurnitureLogic(), fake);

        fake.calls = [];

        // legacy: FurnitureLogic sets direction pre-super, base then applies both
        logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                new Vector3d(2, 3, 0),
                undefined,
                new Vector3d(90, 0, 0),
            ),
        );

        expect(fake.kinds()).toEqual(['setDirection', 'setLocation', 'setDirection']);
        expect(fake.location.x).toBe(2);
        expect(fake.direction.x).toBe(90);
    });

    it('furniture data update is consumed at the furniture level and never descends', () => {
        const fake = new FakeRoomObject();

        fake.location = new Vector3d(1, 1, 0);

        const logic = attach(new FurnitureLogic(), fake);

        fake.calls = [];

        logic.processUpdateMessage(new ObjectDataUpdateMessage(3, undefined, 5));

        expect(fake.kinds()).toEqual(['setState', 'model.setValue', 'model.setValue']);
        expect(fake.state).toBe(3);
        expect(fake.modelValues.get(RoomObjectVariableEnum.FurnitureExtras)).toBe(5);
        expect(fake.kinds()).not.toContain('setLocation');
    });

    it('frozen subclass override runs first, then the registered stages (crackable)', () => {
        const fake = new FakeRoomObject();

        fake.location = new Vector3d(1, 1, 0);
        fake.modelValues.set(RoomObjectVariableEnum.FurnitureRealRoomObject, 1);

        const logic = attach(new FurnitureCrackableLogic(), fake);

        fake.calls = [];

        logic.processUpdateMessage(new ObjectDataUpdateMessage(1, undefined, 0));

        // consumed at the furniture stage, then the frozen tail writes the infostand param
        const kinds = fake.kinds();

        expect(kinds[0]).toBe('setState');
        expect(fake.calls[kinds.length - 1].args[0]).toBe(
            RoomObjectVariableEnum.InfostandExtraParam,
        );
    });

    it('same-tile rotate bounces: message intercepted, stored rotate replayed above the furniture level', () => {
        const fake = new FakeRoomObject();

        fake.location = new Vector3d(1, 1, 0);
        fake.direction = new Vector3d(0, 0, 0);

        const logic = attach(new FurnitureLogic(), fake);

        fake.calls = [];

        // same tile, new direction -> intercepted, nothing reaches the base
        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(1, 1, 0), new Vector3d(90, 0, 0)),
        );

        expect(fake.kinds()).toEqual([]);

        // drive the bounce past its apex; the stored rotate replays through moving/base
        for (let time = 41; time <= 41 * 9; time += 41) logic.update(time);

        expect(fake.kinds()).toContain('setDirection');
        expect(fake.direction.x).toBe(90);
        // the replay carried the stored location through the base stage as well
        expect(fake.kinds()).toContain('setLocation');
    });

    it('turns the rider in the air and restores the landing facing on the same arc', () => {
        const fake = new FakeRoomObject();
        const logic = attach(new AvatarLogic(), fake);
        const source = new Vector3d(1, 1, 0);
        const target = new Vector3d(2, 1, 0);
        const landing = new Vector3d(270, 0, 0);
        logic.processUpdateMessage(
            new ObjectAvatarUpdateMessage(source, target, landing, 270, false, 0, false, 500, false, undefined, 0.5),
        );
        const turn = () => fake.modelValues.get(RoomObjectVariableEnum.FigureSkateTurn);
        logic.update(100);
        expect(turn()).toBe(-180);
        logic.update(350);
        expect(turn()).toBe(-90);
        expect(fake.location.z).toBeCloseTo(0.5);
        logic.update(600);
        expect(turn()).toBe(0);
        expect(fake.direction.x).toBe(270);
        expect(fake.location.x).toBe(2);
        expect(fake.location.z).toBe(0);
    });

    it('avatar update message is processed at BOTH the moving and avatar levels, ancestors first', () => {
        const fake = new FakeRoomObject();
        const logic = attach(new AvatarLogic(), fake);

        fake.calls = [];

        logic.processUpdateMessage(
            new ObjectAvatarUpdateMessage(
                new Vector3d(3, 4, 0),
                new Vector3d(4, 4, 0),
                new Vector3d(180, 0, 0),
                180,
                false,
                0,
            ),
        );

        const kinds = fake.kinds();
        const locationIndex = kinds.indexOf('setLocation');
        const headIndex = fake.calls.findIndex(
            call =>
                call.kind === 'model.setValue' &&
                call.args[0] === RoomObjectVariableEnum.HeadDirection,
        );

        expect(locationIndex).toBeGreaterThanOrEqual(0);
        expect(headIndex).toBeGreaterThanOrEqual(0);
        // legacy super-first: base applied the location before the avatar handler ran
        expect(locationIndex).toBeLessThan(headIndex);
        expect(fake.modelValues.get(RoomObjectVariableEnum.FigureCanStandUp)).toBe(
            false,
        );
    });

    it('avatar posture rides the ctor-keyed handler map', () => {
        const fake = new FakeRoomObject();
        const logic = attach(new AvatarLogic(), fake);

        fake.calls = [];

        logic.processUpdateMessage(new ObjectAvatarPostureUpdateMessage('sit', '0.5'));

        expect(fake.modelValues.get(RoomObjectVariableEnum.FigurePosture)).toBe('sit');
        expect(
            fake.modelValues.get(RoomObjectVariableEnum.FigurePostureParameter),
        ).toBe('0.5');
        expect(fake.kinds()).not.toContain('setLocation');
    });

    it('tile cursor drops foreign messages and repeated source events', () => {
        const fake = new FakeRoomObject();
        const logic = attach(new TileCursorLogic(), fake);

        fake.calls = [];

        // non-cursor messages never reach the base (legacy guard)
        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(5, 5, 0), undefined),
        );

        expect(fake.kinds()).toEqual([]);

        logic.processUpdateMessage(
            new ObjectTileCursorUpdateMessage(new Vector3d(5, 5, 0), 0.5, true, 10),
        );

        expect(fake.kinds()).toEqual(['setLocation', 'model.setValue', 'setState']);
        expect(fake.state).toBe(0);

        fake.calls = [];

        // repeat of the same source event is dropped
        logic.processUpdateMessage(
            new ObjectTileCursorUpdateMessage(new Vector3d(6, 6, 0), 0.5, true, 10),
        );

        expect(fake.kinds()).toEqual([]);
    });

    it('selection arrow applies the base location before resolving visibility', () => {
        const fake = new FakeRoomObject();
        const logic = attach(new SelectionArrowLogic(), fake);

        fake.calls = [];

        logic.processUpdateMessage(
            new ObjectVisibilityUpdateMessage(ObjectVisibilityUpdateMessage.ENABLED),
        );

        expect(fake.kinds()).toEqual(['setState']);
        expect(fake.state).toBe(0);

        fake.calls = [];

        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(2, 2, 0), undefined),
        );

        expect(fake.kinds()).toEqual(['setLocation']);
    });

    it('room logic never descends: generic location messages do not move the room object', () => {
        const fake = new FakeRoomObject();
        const logic = attach(new RoomLogic(), fake);

        fake.calls = [];

        logic.processUpdateMessage(
            new RoomObjectUpdateMessage(new Vector3d(9, 9, 0), undefined),
        );

        expect(fake.kinds()).toEqual([]);

        logic.processUpdateMessage(
            new ObjectRoomUpdateMessage(
                ObjectRoomUpdateMessage.ROOM_FLOOR_UPDATE,
                '111',
            ),
        );

        expect(fake.modelValues.get(RoomObjectVariableEnum.RoomFloorType)).toBe('111');
    });
});
