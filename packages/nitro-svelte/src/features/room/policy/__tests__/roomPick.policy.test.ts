import {
    RoomObjectCategoryEnum,
    RoomObjectHighlightEnum,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { RoomPickClick, RoomPickPlan } from '../../roomPick.state.svelte';
import { roomPick } from '../../roomPick.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';

import { RoomPolicy } from '../RoomPolicy';
import { roomPickPolicy } from '../roomPick.policy';
import { FakeRoomStage, fakeRoomObject } from './FakeRoomStage';

const CRATE = 512;
const SHELF = 513;
const LAMP = 600;
const LIT_TILE = -100;

const { None, Member, Focused, Secondary } = RoomObjectHighlightEnum;

let stage: FakeRoomStage;
let policy: RoomPolicy;
let clicks: { field: string; click: RoomPickClick }[];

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

const arm = (plan: RoomPickPlan) =>
    roomPick.arm(stage.asStage(), plan, (field, pick) =>
        clicks.push({ field, click: pick }),
    );

const highlightOf = (category: RoomObjectCategoryEnum, objectId: number) =>
    stage.objects
        .get(category, objectId)
        ?.getModelValue<number>(RoomObjectVariableEnum.ObjectHighlight);

beforeEach(() => {
    roomScope.reset();

    stage = new FakeRoomStage();
    clicks = [];

    stage.setCategory('crate', RoomObjectCategoryEnum.Floor);
    stage.setCategory('lamp', RoomObjectCategoryEnum.Wall);
    stage.setCategory('tile_cursor', RoomObjectCategoryEnum.Cursor);

    stage.addObject(RoomObjectCategoryEnum.Floor, CRATE, {
        location: new Vector3d(4, 9, 1.5),
        direction: new Vector3d(2),
        state: 1,
        model: { [RoomObjectVariableEnum.FurnitureTypeId]: 77 },
    });
    stage.addObject(RoomObjectCategoryEnum.Floor, SHELF, {
        location: new Vector3d(2, 2, 0),
        direction: new Vector3d(0),
        model: { [RoomObjectVariableEnum.FurnitureTypeId]: 77 },
    });
    stage.addObject(RoomObjectCategoryEnum.Wall, LAMP, {
        model: { [RoomObjectVariableEnum.FurnitureTypeId]: 5 },
    });

    policy = new RoomPolicy(stage.asStage(), [roomPickPolicy], {
        frames: stage.asFrameEmitter(),
        canvas: stage.canvas,
    });
});

afterEach(() => {
    policy.dispose();
    roomScope.reset();
});

/*
 * The room as a field's input (D-E40): a plan arms one field, clicks land there in the
 * form the field takes, and the room lights what every field of the plan holds.
 */
describe('room pick policy', () => {
    it('ignores the room until a field is armed', () => {
        click(CRATE, 'crate');
        clickTile(1, 1);

        expect(clicks).toEqual([]);
        expect(roomPick.isPicking).toBe(false);
    });

    it('hands a furni click to the armed field with the live placement and state, and a tile click as a tile', () => {
        arm({
            fields: [
                {
                    id: 'to',
                    forms: ['furni', 'tile'],
                    furni: [],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });

        click(CRATE, 'crate');
        clickTile(3, 4);

        expect(clicks).toEqual([
            {
                field: 'to',
                click: {
                    form: 'furni',
                    pick: {
                        furniId: CRATE,
                        x: 4,
                        y: 9,
                        z: 1.5,
                        rotation: 2,
                        state: 1,
                        definitionId: 77,
                        category: RoomObjectCategoryEnum.Floor,
                    },
                },
            },
            { field: 'to', click: { form: 'tile', tile: { x: 3, y: 4 } } },
        ]);
        // the answer is handed on, never kept: a policy retaining a handle would show here
        expect(stage.lookups.filter(lookup => lookup.objectId === CRATE)).toHaveLength(
            1,
        );
    });

    it('refuses a click of a form the field does not take, and says which, until a click it can take', () => {
        arm({
            fields: [
                {
                    id: 'furni',
                    forms: ['furni'],
                    furni: [],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'furni',
        });

        clickTile(1, 1);

        expect(clicks).toEqual([]);
        expect(roomPick.refused).toBe('tile');

        click(LAMP, 'lamp');

        expect(clicks.map(entry => entry.click.form)).toEqual(['furni']);
        expect(roomPick.refused).toBeUndefined();

        arm({
            fields: [
                {
                    id: 'tiles',
                    forms: ['tile'],
                    furni: [],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'tiles',
        });
        click(CRATE, 'crate');

        expect(roomPick.refused).toBe('furni');
    });

    it('takes the kind of the piece clicked where the field asks for a kind rather than a piece', () => {
        arm({
            fields: [
                {
                    id: 'kind',
                    forms: ['definition'],
                    furni: [],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'kind',
        });

        click(CRATE, 'crate');

        expect(clicks[0]?.click.form).toBe('definition');
        expect(
            clicks[0]?.click.form === 'definition'
                ? clicks[0].click.pick.definitionId
                : undefined,
        ).toBe(77);
    });

    it('lights the armed field as members, the other fields steady, and puts everything out on disarm (D-W22, D-E40)', () => {
        arm({
            fields: [
                {
                    id: 'furni',
                    forms: ['furni'],
                    furni: [{ furniId: CRATE }],
                    tiles: [],
                    definition: undefined,
                },
                {
                    id: 'to',
                    forms: ['tile'],
                    furni: [],
                    tiles: [{ x: 1, y: 1 }],
                    definition: undefined,
                },
            ],
            armed: 'furni',
        });

        expect(highlightOf(RoomObjectCategoryEnum.Floor, CRATE)).toBe(Member);
        expect(stage.litTiles).toEqual([{ x: 1, y: 1, level: Secondary }]);

        // re-arming the other field swaps the levels without touching what did not change
        arm({
            fields: [
                {
                    id: 'furni',
                    forms: ['furni'],
                    furni: [{ furniId: CRATE }],
                    tiles: [],
                    definition: undefined,
                },
                {
                    id: 'to',
                    forms: ['tile'],
                    furni: [],
                    tiles: [{ x: 1, y: 1 }],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });

        expect(highlightOf(RoomObjectCategoryEnum.Floor, CRATE)).toBe(Secondary);
        expect(stage.litTiles).toEqual([{ x: 1, y: 1, level: Member }]);

        roomPick.disarm();

        expect(highlightOf(RoomObjectCategoryEnum.Floor, CRATE)).toBe(None);
        expect(stage.litTiles).toEqual([]);
        expect(roomPick.isPicking).toBe(false);

        // nothing is faded any more: a picked chair looks picked, not half-deleted
        expect(
            stage.objects
                .get(RoomObjectCategoryEnum.Floor, CRATE)
                ?.getModelValue<number>(
                    RoomObjectVariableEnum.FurnitureAlphaMultiplier,
                ),
        ).toBeUndefined();
    });

    it('finds a piece the document names by id alone whichever wall or floor it is on, and lights a whole kind', () => {
        arm({
            fields: [
                {
                    id: 'furni',
                    forms: ['furni'],
                    furni: [{ furniId: LAMP }],
                    tiles: [],
                    definition: 77,
                },
            ],
            armed: 'furni',
        });

        expect(highlightOf(RoomObjectCategoryEnum.Wall, LAMP)).toBe(Member);
        expect(highlightOf(RoomObjectCategoryEnum.Floor, CRATE)).toBe(Member);
        expect(highlightOf(RoomObjectCategoryEnum.Floor, SHELF)).toBe(Member);
    });

    it('focuses the member a list row hovers, an object or a tile, and lets it go', () => {
        arm({
            fields: [
                {
                    id: 'to',
                    forms: ['furni', 'tile'],
                    furni: [{ furniId: CRATE }],
                    tiles: [{ x: 2, y: 3 }],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });

        roomPick.hover({ objectId: CRATE });

        expect(highlightOf(RoomObjectCategoryEnum.Floor, CRATE)).toBe(Focused);

        roomPick.hover({ tile: { x: 2, y: 3 } });

        expect(highlightOf(RoomObjectCategoryEnum.Floor, CRATE)).toBe(Member);
        expect(stage.litTiles).toEqual([{ x: 2, y: 3, level: Focused }]);

        roomPick.hover(undefined);

        expect(stage.litTiles).toEqual([{ x: 2, y: 3, level: Member }]);
    });

    it('reads a click on a lit tile as a click on that tile', () => {
        stage.addObject(RoomObjectCategoryEnum.Cursor, LIT_TILE, {
            location: new Vector3d(5, 6, 0),
        });
        arm({
            fields: [
                {
                    id: 'to',
                    forms: ['tile'],
                    furni: [],
                    tiles: [{ x: 5, y: 6 }],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });

        click(LIT_TILE, 'tile_cursor');

        expect(clicks).toEqual([
            { field: 'to', click: { form: 'tile', tile: { x: 5, y: 6 } } },
        ]);
    });

    it('forgets a lit member that leaves the room without writing to it', () => {
        arm({
            fields: [
                {
                    id: 'furni',
                    forms: ['furni'],
                    furni: [{ furniId: CRATE }],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'furni',
        });

        stage.removeObject(RoomObjectCategoryEnum.Floor, CRATE);
        stage.fire('object-removed', {
            objectId: CRATE,
            category: RoomObjectCategoryEnum.Floor,
        });

        const lookupsBefore = stage.lookups.length;

        roomPick.disarm();

        // nothing to darken: the object is gone and was not asked for again
        expect(stage.lookups.length).toBe(lookupsBefore);
    });

    it('shows the crosshair only while a field is armed, and drops everything with the room', () => {
        arm({
            fields: [
                {
                    id: 'to',
                    forms: ['tile'],
                    furni: [],
                    tiles: [],
                    definition: undefined,
                },
            ],
            armed: 'to',
        });

        stage.frame();

        expect(stage.cursor).toBe('crosshair');

        roomScope.reset();
        stage.frame();

        expect(stage.cursor).toBe('auto');
        expect(roomPick.isPicking).toBe(false);
    });

    it('releases every subscription with the policy', () => {
        expect(stage.roomBusListeners).toBeGreaterThan(0);
        expect(stage.frameListeners).toBeGreaterThan(0);

        policy.dispose();

        expect(stage.roomBusListeners).toBe(0);
        expect(stage.frameListeners).toBe(0);
    });
});
