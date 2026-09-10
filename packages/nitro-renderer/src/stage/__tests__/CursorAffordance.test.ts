import type { IRoomGeometry, IRoomSpriteMouseEvent } from '@nitrodevco/nitro-api';
import {
    RoomObjectFurnitureActionEvent,
    RoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { AvatarLogic } from '../../room/object/logic/AvatarLogic';
import { FurnitureLogic } from '../../room/object/logic/furniture/FurnitureLogic';
import { FurnitureMultiStateLogic } from '../../room/object/logic/furniture/FurnitureMultiStateLogic';
import { PetLogic } from '../../room/object/logic/PetLogic';
import { RoomLogic } from '../../room/object/logic/RoomLogic';
import type { RoomObjectLogicBase } from '../../room/object/logic/RoomObjectLogicBase';
import { MouseEventType } from '../interaction/MouseEventType';
import { FakeRoomObject, makeFakeEventHandler } from './FakeRoomObject';

const GEOMETRY = {} as IRoomGeometry;

const roll = (type: string, tag = ''): IRoomSpriteMouseEvent =>
    new RoomSpriteMouseEvent(type, 1, tag, 0, 0, 0, 0, false, false, false, false);

// pointer-cursor policy: only objects with a real interaction claim the finger cursor
// (MOUSE_BUTTON) and every claim is released on roll-out (MOUSE_ARROW)
const harness = <L extends RoomObjectLogicBase>(logic: L) => {
    const fake = new FakeRoomObject();
    const { handler, events } = makeFakeEventHandler();

    logic.eventHandler = handler;
    logic.setObject(fake.asController());

    const claims = () =>
        (events as { type?: string }[])
            .map(event => event.type)
            .filter(
                type =>
                    type === RoomObjectFurnitureActionEvent.MOUSE_BUTTON ||
                    type === RoomObjectFurnitureActionEvent.MOUSE_ARROW,
            );

    return { logic, claims };
};

describe('cursor affordance policy', () => {
    it('usable furniture claims the pointer on roll-over and releases it on roll-out', () => {
        const { logic, claims } = harness(new FurnitureMultiStateLogic());

        logic.mouseEvent(roll(MouseEventType.ROLL_OVER), GEOMETRY);
        expect(claims()).toEqual([RoomObjectFurnitureActionEvent.MOUSE_BUTTON]);

        logic.mouseEvent(roll(MouseEventType.ROLL_OUT), GEOMETRY);
        expect(claims()).toEqual([
            RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
            RoomObjectFurnitureActionEvent.MOUSE_ARROW,
        ]);
    });

    it('plain deco furniture never claims the pointer', () => {
        const { logic, claims } = harness(new FurnitureLogic());

        logic.mouseEvent(roll(MouseEventType.ROLL_OVER), GEOMETRY);
        logic.mouseEvent(roll(MouseEventType.ROLL_OUT), GEOMETRY);

        expect(claims()).toEqual([]);
    });

    it('avatars claim and release the pointer', () => {
        const { logic, claims } = harness(new AvatarLogic());

        logic.mouseEvent(roll(MouseEventType.ROLL_OVER), GEOMETRY);
        logic.mouseEvent(roll(MouseEventType.ROLL_OUT), GEOMETRY);

        expect(claims()).toEqual([
            RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
            RoomObjectFurnitureActionEvent.MOUSE_ARROW,
        ]);
    });

    it('pets claim and release the pointer', () => {
        const { logic, claims } = harness(new PetLogic());

        logic.mouseEvent(roll(MouseEventType.ROLL_OVER), GEOMETRY);
        logic.mouseEvent(roll(MouseEventType.ROLL_OUT), GEOMETRY);

        expect(claims()).toEqual([
            RoomObjectFurnitureActionEvent.MOUSE_BUTTON,
            RoomObjectFurnitureActionEvent.MOUSE_ARROW,
        ]);
    });

    it('the room object (tiles and planes) never claims the pointer', () => {
        const { logic, claims } = harness(new RoomLogic());

        logic.mouseEvent(roll(MouseEventType.ROLL_OVER, 'plane.floor@1'), GEOMETRY);
        logic.mouseEvent(roll(MouseEventType.ROLL_OUT, 'plane.floor@1'), GEOMETRY);

        expect(claims()).toEqual([]);
    });
});
