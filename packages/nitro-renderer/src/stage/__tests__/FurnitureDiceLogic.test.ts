import {
    RoomObjectFurnitureActionEvent,
    RoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { FurnitureDiceLogic } from '../../room/object/logic/furniture/FurnitureDiceLogic';
import { IsoProjection } from '../coords/IsoProjection';
import { MouseEventType } from '../interaction/MouseEventType';
import { StageGeometry } from '../room/StageGeometry';
import { FakeRoomObject, makeFakeEventHandler } from './FakeRoomObject';

const { DICE_ACTIVATE, DICE_OFF } = RoomObjectFurnitureActionEvent;
const geometry = new StageGeometry(
    () => IsoProjection.rasterProjection(64),
    () => 64,
);

describe('dice double clicks', () => {
    it.each([
        {
            allSpritesActivate: false,
            tags: ['deactivate', 'activate', 'deactivate', ''],
            states: [100, 3, 3, 3],
            expected: [DICE_ACTIVATE, DICE_ACTIVATE, DICE_OFF],
        },
        {
            allSpritesActivate: true,
            tags: ['', '', ''],
            states: [0, 3, 3],
            expected: [DICE_ACTIVATE, DICE_OFF, DICE_ACTIVATE],
        },
    ])(
        'uses the asset hit regions with allSpritesActivate=$allSpritesActivate',
        ({ allSpritesActivate, tags, states, expected }) => {
            const logic = new FurnitureDiceLogic();
            const object = new FakeRoomObject();
            const { handler, events } = makeFakeEventHandler();
            logic.eventHandler = handler;
            logic.setObject(object.asController());
            logic.initialize({ type: 'furniture', logic: { allSpritesActivate } });

            tags.forEach((tag, i) => {
                object.state = states[i];
                logic.mouseEvent(
                    new RoomSpriteMouseEvent(
                        MouseEventType.DOUBLE_CLICK,
                        1,
                        tag,
                        0,
                        0,
                        0,
                        0,
                        false,
                        false,
                        false,
                        false,
                    ),
                    geometry,
                );
            });

            expect(
                events
                    .filter(
                        (event): event is RoomObjectFurnitureActionEvent =>
                            event instanceof RoomObjectFurnitureActionEvent,
                    )
                    .map(event => event.type),
            ).toEqual(expected);
        },
    );
});
