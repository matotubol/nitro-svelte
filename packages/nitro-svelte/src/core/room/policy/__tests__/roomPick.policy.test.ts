import {
    AvatarGenderType,
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { roomPick } from '#base/core/room/roomPick.state.svelte';
import { roomUnits } from '#base/core/room/roomUnits.state.svelte';
import { roomScope } from '#base/lib/Scope';

import { RoomPolicy } from '../RoomPolicy';
import { roomPickPolicy } from '../roomPick.policy';
import { FakeRoomStage, fakeRoomObject } from './FakeRoomStage';

const CRATE = 512;
const RIDER = 7;

let stage: FakeRoomStage;
let policy: RoomPolicy;

/** One CLICK on the room bus, exactly as the picker delivers it. */
const click = (objectId: number, type: string) => {
    stage.fire(
        'object-mouse',
        new RoomObjectMouseEvent(
            RoomObjectMouseEvent.CLICK,
            fakeRoomObject(objectId, type),
            1,
        ),
    );
};

const clickTile = (x: number, y: number) => {
    stage.fire(
        'object-mouse',
        new RoomObjectTileMouseEvent(
            RoomObjectMouseEvent.CLICK,
            fakeRoomObject(0, 'room'),
            2,
            x,
            y,
            0,
        ),
    );
};

beforeEach(() => {
    roomScope.reset();

    stage = new FakeRoomStage();

    stage.setCategory('crate', RoomObjectCategoryEnum.Floor);
    stage.setCategory('user', RoomObjectCategoryEnum.Unit);

    stage.addObject(RoomObjectCategoryEnum.Floor, CRATE, {
        location: new Vector3d(4, 9, 1.5),
        direction: new Vector3d(2),
    });

    roomUnits.addUnits([
        {
            objectId: RIDER,
            webId: 4242,
            name: 'Rider',
            motto: '',
            figure: '',
            gender: AvatarGenderType.Male,
            userType: 1,
        },
    ]);

    policy = new RoomPolicy(stage.asStage(), [roomPickPolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });
});

afterEach(() => {
    policy.dispose();
    roomScope.reset();
});

describe('room pick policy', () => {
    it('ignores the room until a pick is running', () => {
        click(CRATE, 'crate');

        expect(roomPick.furni).toHaveLength(0);
    });

    it('collects a furni with its live placement and toggles it back off', async () => {
        const answer = roomPick.start(stage.asStage(), 'furni', 'pick two exits');

        click(CRATE, 'crate');

        expect(roomPick.furni).toEqual([
            { furniId: CRATE, x: 4, y: 9, z: 1.5, rotation: 2 },
        ]);

        // dimmed while it is part of the answer
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, CRATE, {
            location: new Vector3d(4, 9, 1.5),
            direction: new Vector3d(2),
        });

        click(CRATE, 'crate');

        expect(roomPick.furni).toHaveLength(0);
        expect(handle).toBeDefined();

        click(CRATE, 'crate');
        roomPick.commit();

        const result = await answer;

        expect(result?.mode).toBe('furni');
        expect(result?.furni.map(pick => pick.furniId)).toEqual([CRATE]);
    });

    it('paints the alpha multiplier while a furni is picked and clears it after', async () => {
        const handle = stage.addObject(RoomObjectCategoryEnum.Floor, CRATE, {
            location: new Vector3d(1, 1, 0),
            direction: new Vector3d(0),
        });

        const answer = roomPick.start(stage.asStage(), 'furni', 'pick');

        click(CRATE, 'crate');

        expect(
            handle.getModelValue<number>(
                RoomObjectVariableEnum.FurnitureAlphaMultiplier,
            ),
        ).toBeLessThan(1);

        roomPick.commit();
        await answer;

        expect(
            handle.getModelValue<number>(
                RoomObjectVariableEnum.FurnitureAlphaMultiplier,
            ),
        ).toBe(1);
    });

    it('turns a clicked unit into its persistent player id', async () => {
        const answer = roomPick.start(stage.asStage(), 'player', 'pick a player');

        click(RIDER, 'user');
        roomPick.commit();

        const result = await answer;

        expect(result?.players).toEqual([
            { playerId: 4242, name: 'Rider', objectId: RIDER },
        ]);
    });

    it('takes tiles off the tile event and never computes one', async () => {
        const answer = roomPick.start(stage.asStage(), 'tile', 'pick six tiles');

        clickTile(3, 4);
        clickTile(5, 6);
        clickTile(3, 4);

        expect(roomPick.tiles).toEqual([{ x: 5, y: 6 }]);

        roomPick.commit();

        expect((await answer)?.tiles).toEqual([{ x: 5, y: 6 }]);
    });

    it('answers a cancel with nothing at all', async () => {
        const answer = roomPick.start(stage.asStage(), 'tile', 'pick');

        clickTile(1, 1);
        roomPick.cancel();

        expect(await answer).toBeUndefined();
        expect(roomPick.isPicking).toBe(false);
    });

    it('drops a member that leaves the room', async () => {
        const answer = roomPick.start(stage.asStage(), 'furni', 'pick');

        click(CRATE, 'crate');

        expect(roomPick.furni).toHaveLength(1);

        stage.fire('object-removed', {
            objectId: CRATE,
            category: RoomObjectCategoryEnum.Floor,
        });

        expect(roomPick.furni).toHaveLength(0);

        roomPick.cancel();

        expect(await answer).toBeUndefined();
    });

    it('shows the crosshair only while a pick is running', async () => {
        const answer = roomPick.start(stage.asStage(), 'tile', 'pick');

        stage.frame();

        expect(stage.cursor).toBe('crosshair');

        roomPick.cancel();
        stage.frame();

        expect(stage.cursor).toBe('auto');
        expect(await answer).toBeUndefined();
    });

    it('releases every subscription with the policy', () => {
        expect(stage.roomBusListeners).toBeGreaterThan(0);
        expect(stage.frameListeners).toBeGreaterThan(0);

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);
        expect(stage.frameListeners).toBe(0);
    });
});
