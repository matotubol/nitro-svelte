import type {
    IRoomObjectController,
    IRoomObjectUpdateMessage,
} from '@nitrodevco/nitro-api';
import {
    RoomObjectCategoryEnum,
    RoomObjectHighlightEnum,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import { describe, expect, it, vi } from 'vitest';

import { ObjectTileCursorUpdateMessage } from '../../room/messages';
import { FrameDriver } from '../frame/FrameDriver';
import { GpuService } from '../gpu/GpuService';
import { RoomSpecialIds, RoomStage } from '../room/RoomStage';
import { TileHighlightSet } from '../room/TileHighlights';

const { Member, Secondary, Focused } = RoomObjectHighlightEnum;

/*
 * The editor's lit tiles (D-E41): a set the stage keeps in step with the UI's last word,
 * one cursor-shaped object per tile. The planner decides what changes; the stage makes,
 * retints and drops objects on its say-so and sits each one on the floor at its tile.
 */
describe('TileHighlightSet', () => {
    it('gives each new tile an id counting down from the first, and retints or drops the rest', () => {
        const set = new TileHighlightSet(-100);

        const first = set.plan([
            { x: 1, y: 2, level: Member },
            { x: 3, y: 4, level: Secondary },
        ]);

        expect(
            first.added.map(entry => [entry.id, entry.x, entry.y, entry.level]),
        ).toEqual([
            [-100, 1, 2, Member],
            [-101, 3, 4, Secondary],
        ]);
        expect(first.changed).toEqual([]);
        expect(first.removed).toEqual([]);

        const second = set.plan([
            { x: 3, y: 4, level: Focused },
            { x: 5, y: 5, level: Member },
        ]);

        expect(second.added.map(entry => [entry.id, entry.x, entry.y])).toEqual([
            [-102, 5, 5],
        ]);
        expect(second.changed.map(entry => [entry.id, entry.level])).toEqual([
            [-101, Focused],
        ]);
        expect(second.removed).toEqual([-100]);
        expect(set.size).toBe(2);
    });

    it('takes the last word on a tile named twice, and clears everything at once', () => {
        const set = new TileHighlightSet(-100);

        const plan = set.plan([
            { x: 1, y: 1, level: Member },
            { x: 1, y: 1, level: Focused },
        ]);

        expect(plan.added.map(entry => entry.level)).toEqual([Focused]);
        expect(set.clear()).toEqual([-100]);
        expect(set.size).toBe(0);
    });

    it('forgets a tile the stage could not make an object for, so the next call asks again', () => {
        const set = new TileHighlightSet(-100);

        set.plan([{ x: 1, y: 1, level: Member }]);
        set.forget(-100);

        expect(set.size).toBe(0);
        expect(set.plan([{ x: 1, y: 1, level: Member }]).added).toHaveLength(1);
    });
});

// classic left-door model: door notch at (1,2), dir 90
const MODEL = ['xxxxxx', 'xx0000', 'x00000', 'xx0000', 'xx0000', 'xxxxxx'].join('\r');

type FakeObject = {
    object: IRoomObjectController;
    messages: IRoomObjectUpdateMessage[];
    model: Map<string, unknown>;
};

const makeFakeObject = (id: number): FakeObject => {
    const messages: IRoomObjectUpdateMessage[] = [];
    const model = new Map<string, unknown>();

    const object = {
        id,
        instanceId: id,
        type: 'tile_cursor',
        isReady: true,
        model: {
            getValue: (key: string) => model.get(key) as never,
            setValue: (key: string, value: unknown) => model.set(key, value),
        },
        processUpdateMessage: (message: IRoomObjectUpdateMessage) =>
            messages.push(message),
    } as unknown as IRoomObjectController;

    return { object, messages, model };
};

const makeStage = () => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => {}, 32);
    const stage = new RoomStage(1, { gpu, driver, unregister: () => {} });
    const fakes = new Map<number, FakeObject>();

    // no content loader in node: the cursor objects are stood in for by id
    const created = vi
        .spyOn(stage, 'createRoomObjectAndInitialize')
        .mockImplementation((objectId: number) => {
            const fake = makeFakeObject(objectId);

            fakes.set(objectId, fake);

            return fake.object;
        });
    vi.spyOn(stage, 'getObject').mockImplementation(
        (objectId: number) => fakes.get(objectId)?.object,
    );

    const removed = vi
        .spyOn(stage, 'removeObject')
        .mockImplementation((objectId: number) => {
            fakes.delete(objectId);
        });

    // the floor plan makes the pointer's own cursor through the same door; only the lit tiles count
    const highlightsMade = (): number[] =>
        created.mock.calls
            .map(([objectId]) => objectId)
            .filter(objectId => objectId <= RoomSpecialIds.TILE_HIGHLIGHT_FIRST);

    return { stage, fakes, created, removed, highlightsMade };
};

describe('RoomStage.setTileHighlights', () => {
    it('makes one cursor object per tile, on the floor at the tile, tinted at its level', () => {
        const { stage, fakes, created } = makeStage();

        stage.parseFloorPlan(MODEL, -1);
        stage.setTileHighlights([
            { x: 2, y: 1, level: Member },
            { x: 3, y: 2, level: Secondary },
        ]);

        const first = fakes.get(RoomSpecialIds.TILE_HIGHLIGHT_FIRST);
        const second = fakes.get(RoomSpecialIds.TILE_HIGHLIGHT_FIRST - 1);

        expect(first?.messages).toHaveLength(1);

        const placed = first?.messages[0];

        expect(placed).toBeInstanceOf(ObjectTileCursorUpdateMessage);
        expect(placed?.location).toMatchObject({ x: 2, y: 1, z: 0 });
        expect((placed as ObjectTileCursorUpdateMessage).visible).toBe(true);
        expect(first?.model.get(RoomObjectVariableEnum.ObjectHighlight)).toBe(Member);
        expect(second?.model.get(RoomObjectVariableEnum.ObjectHighlight)).toBe(
            Secondary,
        );
        expect(created).toHaveBeenCalledWith(
            RoomSpecialIds.TILE_HIGHLIGHT_FIRST,
            'tile_cursor',
            RoomObjectCategoryEnum.Cursor,
        );
    });

    it('retints a tile whose level moved without remaking it, drops one that left, and clears on an empty list', () => {
        const { stage, fakes, removed, highlightsMade } = makeStage();

        stage.parseFloorPlan(MODEL, -1);
        stage.setTileHighlights([
            { x: 2, y: 1, level: Member },
            { x: 3, y: 2, level: Member },
        ]);
        stage.setTileHighlights([{ x: 3, y: 2, level: Focused }]);

        expect(removed).toHaveBeenCalledWith(
            RoomSpecialIds.TILE_HIGHLIGHT_FIRST,
            RoomObjectCategoryEnum.Cursor,
            true,
        );
        expect(highlightsMade()).toHaveLength(2);

        const kept = fakes.get(RoomSpecialIds.TILE_HIGHLIGHT_FIRST - 1);

        expect(kept?.model.get(RoomObjectVariableEnum.ObjectHighlight)).toBe(Focused);
        expect(kept?.messages).toHaveLength(1);

        stage.setTileHighlights([]);

        expect(fakes.has(RoomSpecialIds.TILE_HIGHLIGHT_FIRST - 1)).toBe(false);
        expect(highlightsMade()).toHaveLength(2);
    });

    it('does nothing once the stage is disposed', () => {
        const { stage, highlightsMade } = makeStage();

        stage.parseFloorPlan(MODEL, -1);
        stage.dispose();
        stage.setTileHighlights([{ x: 2, y: 1, level: Member }]);

        expect(highlightsMade()).toEqual([]);
    });
});
