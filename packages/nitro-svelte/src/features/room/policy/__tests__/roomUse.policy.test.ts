import {
    RoomObjectCategoryEnum,
    RoomObjectFurnitureActionEvent,
    RoomObjectOperationType,
    RoomObjectStateChangedEvent,
} from '@nitrodevco/nitro-api';
import {
    DiceOffComposer,
    ThrowDiceComposer,
    UseFurnitureComposer,
} from '@nitrodevco/nitro-packets';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { socket } from '#base/runtime/net/socket.svelte';

import { room } from '../../room.state.svelte';
import { roomBuild } from '../../roomBuild.state.svelte';
import { roomPick } from '../../roomPick.state.svelte';
import { RoomPolicy } from '../RoomPolicy';
import { roomUsePolicy } from '../roomUse.policy';
import { fakeRoomObject, FakeRoomStage } from './FakeRoomStage';

const LAMP = 7;
const POSTER = 9;
const DICE = 4;

/** A room holding one of each thing this module can be asked about. */
const makeStage = () => {
    const stage = new FakeRoomStage()
        .setCategory('lamp', RoomObjectCategoryEnum.Floor)
        .setCategory('poster', RoomObjectCategoryEnum.Wall)
        .setCategory('dice', RoomObjectCategoryEnum.Floor)
        .setCategory('user', RoomObjectCategoryEnum.Unit);

    stage.addObject(RoomObjectCategoryEnum.Floor, LAMP);
    stage.addObject(RoomObjectCategoryEnum.Wall, POSTER);
    stage.addObject(RoomObjectCategoryEnum.Floor, DICE);

    return stage;
};

const makePolicy = (stage: FakeRoomStage) =>
    new RoomPolicy(stage.asStage(), [roomUsePolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });

const stateChange = (type: string, objectId: number, objectType: string, state = 0) =>
    new RoomObjectStateChangedEvent(type, fakeRoomObject(objectId, objectType), state);

const spyOnIntents = () => ({
    useFurni: vi.spyOn(room, 'useFurni').mockImplementation(() => undefined),
    randomize: vi
        .spyOn(room, 'randomizeFurniState')
        .mockImplementation(() => undefined),
});

describe('roomUsePolicy', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([
        [RoomObjectFurnitureActionEvent.DICE_ACTIVATE, ThrowDiceComposer],
        [RoomObjectFurnitureActionEvent.DICE_OFF, DiceOffComposer],
    ] as const)('sends the placed die id for %s', (type, composer) => {
        const stage = makeStage();
        const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
        const phase = room.phase;
        const spectator = room.isSpectator;
        const policy = makePolicy(stage);
        try {
            room.phase = 'ready';
            room.isSpectator = false;
            const event = new RoomObjectFurnitureActionEvent(
                type,
                fakeRoomObject(DICE, 'dice'),
            );
            stage.fire('object-furniture-action', event);
            room.isSpectator = true;
            stage.fire('object-furniture-action', event);
            room.isSpectator = false;
            stage.removeObject(RoomObjectCategoryEnum.Floor, DICE);
            stage.fire('object-furniture-action', event);
            expect(send).toHaveBeenCalledTimes(1);
            const packet = send.mock.calls[0]?.[0];
            expect(packet).toBeInstanceOf(composer);
            expect(packet?.compose()).toEqual([DICE]);
        } finally {
            room.phase = phase;
            room.isSpectator = spectator;
            policy.dispose();
        }
    });

    it('sends the placed teleporter id and waits for the room to move the avatar', () => {
        const stage = makeStage();
        stage.setCategory('door', RoomObjectCategoryEnum.Floor);
        stage.addObject(RoomObjectCategoryEnum.Floor, 202);
        const policy = makePolicy(stage);
        const send = vi.spyOn(socket, 'send').mockImplementation(() => undefined);
        const phase = room.phase;
        const spectator = room.isSpectator;
        try {
            room.phase = 'ready';
            room.isSpectator = false;
            stage.fire(
                'object-state-changed',
                stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, 202, 'door', 0),
            );
            expect(send).toHaveBeenCalledTimes(1);
            const packet = send.mock.calls[0]?.[0];
            expect(packet).toBeInstanceOf(UseFurnitureComposer);
            expect(packet?.compose()).toEqual([202, 0]);
            expect(room.phase).toBe('ready');
        } finally {
            room.phase = phase;
            room.isSpectator = spectator;
            policy.dispose();
        }
    });

    it('sends the selected floor item id for a one-way door action', () => {
        const stage = makeStage();
        const enter = vi
            .spyOn(room, 'enterOneWayDoor')
            .mockImplementation(() => undefined);
        const { useFurni } = spyOnIntents();
        makePolicy(stage);

        stage.fire(
            'object-furniture-action',
            new RoomObjectFurnitureActionEvent(
                RoomObjectFurnitureActionEvent.ENTER_ONEWAYDOOR,
                fakeRoomObject(LAMP, 'lamp'),
            ),
        );

        expect(enter).toHaveBeenCalledExactlyOnceWith(LAMP);
        expect(useFurni).not.toHaveBeenCalled();
    });

    it('turns a floor furni state change into a use carrying the shown state', () => {
        const stage = makeStage();
        const { useFurni } = spyOnIntents();

        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, LAMP, 'lamp', 2),
        );

        expect(useFurni).toHaveBeenCalledWith(LAMP, RoomObjectCategoryEnum.Floor, 2);
    });

    it('routes a wall item through the same call, by category', () => {
        const stage = makeStage();
        const { useFurni } = spyOnIntents();

        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, POSTER, 'poster'),
        );

        expect(useFurni).toHaveBeenCalledWith(POSTER, RoomObjectCategoryEnum.Wall, 0);
    });

    it('asks the server to roll rather than to advance a state', () => {
        const stage = makeStage();
        const { useFurni, randomize } = spyOnIntents();

        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_RANDOM, DICE, 'dice'),
        );

        expect(randomize).toHaveBeenCalledWith(DICE, 0);
        expect(useFurni).not.toHaveBeenCalled();
    });

    it('never sends the floor roll packet for a wall item', () => {
        const stage = makeStage();
        const { useFurni, randomize } = spyOnIntents();

        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_RANDOM, POSTER, 'poster'),
        );

        expect(randomize).not.toHaveBeenCalled();
        expect(useFurni).toHaveBeenCalledWith(POSTER, RoomObjectCategoryEnum.Wall, 0);
    });

    it('stands down while a pick is running (D-W18)', () => {
        const stage = makeStage();
        const { useFurni } = spyOnIntents();

        vi.spyOn(roomPick, 'isPicking', 'get').mockReturnValue(true);
        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, LAMP, 'lamp'),
        );

        expect(useFurni).not.toHaveBeenCalled();
    });

    it('stands down while a build operation is in flight', () => {
        const stage = makeStage();
        const { useFurni } = spyOnIntents();

        vi.spyOn(roomBuild, 'operationType', 'get').mockReturnValue(
            RoomObjectOperationType.OBJECT_MOVE,
        );
        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, LAMP, 'lamp'),
        );

        expect(useFurni).not.toHaveBeenCalled();
    });

    it('says nothing about an object that has already left the room', () => {
        const stage = makeStage();
        const { useFurni } = spyOnIntents();

        makePolicy(stage);
        stage.removeObject(RoomObjectCategoryEnum.Floor, LAMP);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, LAMP, 'lamp'),
        );

        expect(useFurni).not.toHaveBeenCalled();
    });

    it('ignores a state change from anything that is not furniture', () => {
        const stage = makeStage();
        const { useFurni, randomize } = spyOnIntents();

        makePolicy(stage);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, 3, 'user'),
        );

        expect(useFurni).not.toHaveBeenCalled();
        expect(randomize).not.toHaveBeenCalled();
    });

    it('dispose() leaves zero listeners and stops sending', () => {
        const stage = makeStage();
        const { useFurni } = spyOnIntents();
        const policy = makePolicy(stage);

        expect(stage.roomBusListeners).toBe(4);

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);

        stage.fire(
            'object-state-changed',
            stateChange(RoomObjectStateChangedEvent.STATE_CHANGE, LAMP, 'lamp'),
        );

        expect(useFurni).not.toHaveBeenCalled();
    });
});
