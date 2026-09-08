import type { IRoomObject } from '@nitrodevco/nitro-api';
import {
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type {
    RoomEventName,
    RoomEventPayloads,
    RoomStage,
} from '@nitrodevco/nitro-renderer';
import {
    ObjectAvatarSelectedMessage,
    ObjectSelectedMessage,
    ObjectVisibilityUpdateMessage,
    RoomSpecialIds,
} from '@nitrodevco/nitro-renderer';
import { beforeEach, describe, expect, it } from 'vitest';

import type { RoomPolicyContext } from '../RoomPolicy';

import { roomSelection } from '../../roomSelection.state.svelte';
import { roomSelectionPolicy } from '../roomSelection.policy';

type FakeObject = { type: string; model: Record<string, unknown>; messages: string[] };

/** Engine messages recorded as strings, so an expectation reads as the sequence it is. */
const describeMessage = (message: unknown): string => {
    if (message instanceof ObjectAvatarSelectedMessage)
        return `avatar:${message.selected}`;
    if (message instanceof ObjectSelectedMessage) return `selected:${message.selected}`;
    if (message instanceof ObjectVisibilityUpdateMessage)
        return `arrow:${message.type === ObjectVisibilityUpdateMessage.ENABLED ? 'on' : 'off'}`;

    return 'unknown';
};

/*
 * Stands in for RoomPolicy and the RoomStage it wraps, the same way M2's camera
 * harness does: `dispose()` releases exactly what the module registered through
 * the ctx, which is what the leak contract asserts about a policy module.
 */
const makeHarness = () => {
    const roomListeners = new Map<RoomEventName, Set<(payload: never) => void>>();
    const releases: (() => void)[] = [];

    const emitted: { name: RoomEventName; payload: unknown }[] = [];
    // one entry per objects.get — a retained handle would leave this flat
    const lookups: { category: number; objectId: number }[] = [];
    const objects = new Map<string, FakeObject>();
    const categories = new Map<string, RoomObjectCategoryEnum>([
        ['room', RoomObjectCategoryEnum.Room],
        ['user', RoomObjectCategoryEnum.Unit],
        ['chair', RoomObjectCategoryEnum.Floor],
        ['poster5', RoomObjectCategoryEnum.Wall],
    ]);

    const key = (category: number, objectId: number) => `${category}:${objectId}`;

    const add = (
        category: RoomObjectCategoryEnum,
        objectId: number,
        type: string,
        model: Record<string, unknown> = {},
    ): FakeObject => {
        const object: FakeObject = { type, model, messages: [] };

        objects.set(key(category, objectId), object);

        return object;
    };

    const stage = {
        disposed: false,
        events: {
            emit: (name: RoomEventName, payload: unknown) =>
                emitted.push({ name, payload }),
        },
        objects: {
            get: (category: RoomObjectCategoryEnum, objectId: number) => {
                lookups.push({ category, objectId });

                const object = objects.get(key(category, objectId));

                if (!object) return undefined;

                return {
                    type: object.type,
                    getModelValue: (variable: string) => object.model[variable],
                    apply: (message: unknown) =>
                        object.messages.push(describeMessage(message)),
                };
            },
            categoryForObject: (object: IRoomObject) =>
                categories.get(object.type) ?? RoomObjectCategoryEnum.Minimum,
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
        // M3 subscribes to no frame, touches no cursor and releases nothing
        // beyond the room bus
        onFrame: () => undefined,
        setCursor: () => undefined,
        disposer: {} as unknown as RoomPolicyContext['disposer'],
    };

    // the selection arrow exists from room init on, hidden by its own logic
    add(RoomObjectCategoryEnum.Cursor, RoomSpecialIds.ARROW, 'selection_arrow');

    return {
        ctx,
        stage,
        emitted,
        lookups,
        add,
        messagesOf: (category: RoomObjectCategoryEnum, objectId: number) =>
            objects.get(key(category, objectId))?.messages ?? [],
        namesOf: () => emitted.map(entry => entry.name),
        emit: <K extends RoomEventName>(name: K, payload: RoomEventPayloads[K]) => {
            for (const cb of roomListeners.get(name) ?? [])
                (cb as (payload: RoomEventPayloads[K]) => void)(payload);
        },
        dispose: () => {
            for (const release of releases) release();

            releases.length = 0;
        },
        listenerCount: () =>
            [...roomListeners.values()].reduce((total, set) => total + set.size, 0),
    };
};

let nextEventId = 1;

const mouse = (
    type: string,
    objectId: number,
    objectType: string,
    eventId = nextEventId++,
): RoomEventPayloads['object-mouse'] =>
    new RoomObjectMouseEvent(
        type,
        { id: objectId, type: objectType } as IRoomObject,
        eventId,
    );

describe('roomSelectionPolicy', () => {
    beforeEach(() => roomSelection.reset());

    it('turns a click on furni into one snapshot and one announcement', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));

        expect(roomSelection.selected).toEqual({
            objectId: 7,
            category: RoomObjectCategoryEnum.Floor,
            type: 'chair',
            userType: undefined,
        });
        expect(harness.messagesOf(RoomObjectCategoryEnum.Floor, 7)).toEqual([
            'selected:true',
        ]);
        expect(harness.emitted).toEqual([
            {
                name: 'object-selected',
                payload: { objectId: 7, category: RoomObjectCategoryEnum.Floor },
            },
        ]);
    });

    it('un-highlights the outgoing furni when the selection moves', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        harness.add(RoomObjectCategoryEnum.Floor, 8, 'chair');
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));
        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 8, 'chair'));

        expect(harness.messagesOf(RoomObjectCategoryEnum.Floor, 7)).toEqual([
            'selected:true',
            'selected:false',
        ]);
        expect(harness.messagesOf(RoomObjectCategoryEnum.Floor, 8)).toEqual([
            'selected:true',
        ]);
        expect(roomSelection.selected?.objectId).toBe(8);
    });

    it('points the selection arrow at a clicked avatar and away again', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Unit, 3, 'user');
        harness.add(RoomObjectCategoryEnum.Room, RoomSpecialIds.ROOM, 'room');
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 3, 'user'));

        expect(roomSelection.selected?.category).toBe(RoomObjectCategoryEnum.Unit);
        expect(harness.messagesOf(RoomObjectCategoryEnum.Unit, 3)).toEqual([
            'avatar:true',
        ]);
        expect(
            harness.messagesOf(RoomObjectCategoryEnum.Cursor, RoomSpecialIds.ARROW),
        ).toEqual(['arrow:on']);

        harness.emit(
            'object-mouse',
            mouse(RoomObjectMouseEvent.CLICK, RoomSpecialIds.ROOM, 'room'),
        );

        expect(roomSelection.selected).toBeUndefined();
        expect(harness.messagesOf(RoomObjectCategoryEnum.Unit, 3)).toEqual([
            'avatar:true',
            'avatar:false',
        ]);
        expect(
            harness.messagesOf(RoomObjectCategoryEnum.Cursor, RoomSpecialIds.ARROW),
        ).toEqual(['arrow:on', 'arrow:off']);
        expect(harness.namesOf()).toEqual(['object-selected', 'object-deselected']);
    });

    it.each([
        [RoomObjectCategoryEnum.Floor, 'chair'],
        [RoomObjectCategoryEnum.Wall, 'poster5'],
        [RoomObjectCategoryEnum.Unit, 'user'],
    ])(
        'keeps category %s selected when the same click also hits the room',
        (category, type) => {
            const harness = makeHarness();

            harness.add(category, 7, type);
            roomSelectionPolicy(harness.ctx);
            harness.emit(
                'object-mouse',
                mouse(RoomObjectMouseEvent.CLICK, 7, type, 100),
            );
            harness.emit(
                'object-mouse',
                mouse(RoomObjectMouseEvent.CLICK, RoomSpecialIds.ROOM, 'room', 100),
            );
            expect(roomSelection.selected?.objectId).toBe(7);
            expect(harness.namesOf()).toEqual(['object-selected']);

            harness.emit(
                'object-mouse',
                mouse(RoomObjectMouseEvent.CLICK, RoomSpecialIds.ROOM, 'room', 101),
            );
            expect(roomSelection.selected).toBeUndefined();
            expect(harness.namesOf()).toEqual(['object-selected', 'object-deselected']);
        },
    );

    it('holds the selection through the room click that commits a build operation', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        harness.add(RoomObjectCategoryEnum.Room, RoomSpecialIds.ROOM, 'room');
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));
        roomSelection.setOperationActive(true);
        harness.emit(
            'object-mouse',
            mouse(RoomObjectMouseEvent.CLICK, RoomSpecialIds.ROOM, 'room'),
        );

        expect(roomSelection.selected?.objectId).toBe(7);

        roomSelection.setOperationActive(false);
        harness.emit(
            'object-mouse',
            mouse(RoomObjectMouseEvent.CLICK, RoomSpecialIds.ROOM, 'room'),
        );

        expect(roomSelection.selected).toBeUndefined();
    });

    it('highlights a selection-disabled furni but opens nothing on it', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        harness.add(RoomObjectCategoryEnum.Floor, 9, 'chair', {
            [RoomObjectVariableEnum.FurnitureSelectionDisabled]: 1,
        });
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));
        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 9, 'chair'));

        // the engine still lights it up; only the widget selection is withheld
        expect(harness.messagesOf(RoomObjectCategoryEnum.Floor, 9)).toEqual([
            'selected:true',
        ]);
        expect(roomSelection.selected).toBeUndefined();
        expect(harness.namesOf()).toEqual(['object-selected', 'object-deselected']);
    });

    it('forwards hover and double click onto the bus untouched', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Unit, 3, 'user');
        roomSelectionPolicy(harness.ctx);

        harness.emit(
            'object-mouse',
            mouse(RoomObjectMouseEvent.MOUSE_ENTER, 3, 'user'),
        );
        harness.emit(
            'object-mouse',
            mouse(RoomObjectMouseEvent.MOUSE_LEAVE, 3, 'user'),
        );
        harness.emit(
            'object-mouse',
            mouse(RoomObjectMouseEvent.DOUBLE_CLICK, 3, 'user'),
        );

        expect(harness.emitted).toEqual([
            {
                name: 'object-roll-over',
                payload: { objectId: 3, category: RoomObjectCategoryEnum.Unit },
            },
            {
                name: 'object-roll-out',
                payload: { objectId: 3, category: RoomObjectCategoryEnum.Unit },
            },
            {
                name: 'object-double-clicked',
                payload: { objectId: 3, category: RoomObjectCategoryEnum.Unit },
            },
        ]);
        // hover is not selection
        expect(roomSelection.selected).toBeUndefined();
    });

    it('drops the selection when the selected object leaves the room', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));
        harness.emit('object-removed', {
            objectId: 8,
            category: RoomObjectCategoryEnum.Floor,
        });

        expect(roomSelection.selected?.objectId).toBe(7);

        harness.emit('object-removed', {
            objectId: 7,
            category: RoomObjectCategoryEnum.Floor,
        });

        expect(roomSelection.selected).toBeUndefined();
        expect(harness.namesOf()).toEqual(['object-selected', 'object-deselected']);
    });

    it('looks objects up per use instead of retaining a handle', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        roomSelectionPolicy(harness.ctx);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));

        const before = harness.lookups.length;

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));

        expect(harness.lookups.length).toBeGreaterThan(before);
    });

    it('dispose() leaves zero listeners', () => {
        const harness = makeHarness();

        harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
        roomSelectionPolicy(harness.ctx);

        // one 'object-mouse' + one 'object-removed', both on the room bus
        expect(harness.listenerCount()).toBe(2);

        harness.dispose();

        expect(harness.listenerCount()).toBe(0);

        harness.emit('object-mouse', mouse(RoomObjectMouseEvent.CLICK, 7, 'chair'));

        expect(roomSelection.selected).toBeUndefined();
        expect(harness.emitted.length).toBe(0);
    });
});

it('opens the wall infostand using the clicked instance even with a shared floor name', () => {
    roomSelection.reset();
    const harness = makeHarness();
    harness.add(RoomObjectCategoryEnum.Floor, 7, 'chair');
    harness.add(RoomObjectCategoryEnum.Wall, 7, 'chair');
    const wall = { id: 7, type: 'chair' } as IRoomObject;
    const original = harness.stage.objects.categoryForObject;
    harness.stage.objects.categoryForObject = object =>
        object === wall ? RoomObjectCategoryEnum.Wall : original(object);
    roomSelectionPolicy(harness.ctx);
    harness.emit(
        'object-mouse',
        new RoomObjectMouseEvent(RoomObjectMouseEvent.CLICK, wall, 99),
    );
    expect(roomSelection.selected?.category).toBe(RoomObjectCategoryEnum.Wall);
    expect(harness.messagesOf(RoomObjectCategoryEnum.Wall, 7)).toContain(
        'selected:true',
    );
    expect(harness.messagesOf(RoomObjectCategoryEnum.Floor, 7)).not.toContain(
        'selected:true',
    );
    harness.dispose();
    roomSelection.reset();
});
