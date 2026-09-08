import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import type { RoomFurniPick } from '#base/features/room/roomPick.state.svelte';

import {
    asEveryOfKind,
    holdsOne,
    pickFieldOf,
    pickFormsOf,
    valueAfterClick,
} from '../wiredPickFields';
import type { WiredField } from '../wiredVocabulary';
import { vocabulary } from './vocabularyFixture';

const fieldOf = (type: string, name: string): WiredField => {
    const field = vocabulary()
        .nodes.find(node => node.type === type)
        ?.fields.find(candidate => candidate.name === name);

    if (!field) throw new Error(`no field ${type}.${name} in the fixture`);

    return field;
};

const chair: RoomFurniPick = {
    furniId: 9,
    x: 4,
    y: 4,
    z: 0.5,
    rotation: 2,
    state: 1,
    definitionId: 77,
    category: RoomObjectCategoryEnum.Floor,
};
const CHAIR_STORED = {
    furniId: 9,
    x: 4,
    y: 4,
    z: 0.5,
    rotation: 2,
    definitionId: 77,
    state: 1,
};

/*
 * A dialog's fields as the room sees them (D-E40), and what a click makes of a value:
 * the click decides the form (D-E37), a collecting field toggles, a one-thing field
 * replaces, and a piece can stand for its whole kind where the field takes both.
 */
describe('pickFormsOf', () => {
    it('reads a Subject field from its forms and an older pick kind from its kind', () => {
        expect(pickFormsOf(fieldOf('effect.teleport_player', 'to'))).toEqual([
            'furni',
            'tile',
        ]);
        expect(pickFormsOf(fieldOf('effect.teleport_player', 'who'))).toEqual([]);
        expect(pickFormsOf(fieldOf('effect.set_state', 'target'))).toEqual([
            'furni',
            'definition',
        ]);
        expect(pickFormsOf(fieldOf('trigger.player_step_on', 'furni'))).toEqual([
            'furni',
        ]);
        expect(pickFormsOf(fieldOf('selector.tiles', 'tiles'))).toEqual(['tile']);
        expect(pickFormsOf(fieldOf('effect.say', 'text'))).toEqual([]);
        expect(holdsOne(fieldOf('trigger.player_step_on', 'furni'))).toBe(false);
    });
});

describe('pickFieldOf', () => {
    it('says what a field holds in the shape the room lights, and nothing for a field the room cannot answer', () => {
        const to = fieldOf('effect.teleport_player', 'to');

        expect(pickFieldOf(to, undefined)).toEqual({
            id: 'to',
            forms: ['furni', 'tile'],
            furni: [],
            tiles: [],
            definition: undefined,
        });
        expect(pickFieldOf(to, { tiles: [{ x: 1, y: 2 }] })?.tiles).toEqual([
            { x: 1, y: 2 },
        ]);
        expect(pickFieldOf(to, { furni: [CHAIR_STORED, 'junk'] })?.furni).toEqual([
            { furniId: 9 },
        ]);
        expect(pickFieldOf(to, { binding: '$exits' })).toEqual({
            id: 'to',
            forms: ['furni', 'tile'],
            furni: [],
            tiles: [],
            definition: undefined,
        });
        expect(
            pickFieldOf(fieldOf('effect.set_state', 'target'), { definition: 77 })
                ?.definition,
        ).toBe(77);
        expect(
            pickFieldOf(fieldOf('trigger.player_step_on', 'furni'), [CHAIR_STORED])
                ?.furni,
        ).toEqual([{ furniId: 9 }]);
        expect(
            pickFieldOf(fieldOf('selector.tiles', 'tiles'), [{ x: 3, y: 3 }])?.tiles,
        ).toEqual([{ x: 3, y: 3 }]);
        expect(
            pickFieldOf(fieldOf('effect.teleport_player', 'who'), {
                binding: '$actor',
            }),
        ).toBeUndefined();
    });
});

describe('valueAfterClick', () => {
    const to = fieldOf('effect.teleport_player', 'to');

    it('toggles a piece or a tile in a Subject field, keeping the snapshot a pick took', () => {
        const withChair = valueAfterClick(to, undefined, {
            form: 'furni',
            pick: chair,
        });

        expect(withChair).toEqual({ furni: [CHAIR_STORED] });
        expect(valueAfterClick(to, withChair, { form: 'furni', pick: chair })).toEqual({
            furni: [],
        });

        const withTile = valueAfterClick(
            to,
            { tiles: [{ x: 1, y: 1 }] },
            { form: 'tile', tile: { x: 2, y: 2 } },
        );

        expect(withTile).toEqual({
            tiles: [
                { x: 1, y: 1 },
                { x: 2, y: 2 },
            ],
        });
        expect(
            valueAfterClick(to, withTile, { form: 'tile', tile: { x: 1, y: 1 } }),
        ).toEqual({ tiles: [{ x: 2, y: 2 }] });
    });

    it('lets the click decide the form: a tile after pieces replaces them, a piece after a binding replaces it', () => {
        expect(
            valueAfterClick(
                to,
                { furni: [CHAIR_STORED] },
                { form: 'tile', tile: { x: 2, y: 2 } },
            ),
        ).toEqual({ tiles: [{ x: 2, y: 2 }] });
        expect(
            valueAfterClick(to, { binding: '$exits' }, { form: 'furni', pick: chair }),
        ).toEqual({ furni: [CHAIR_STORED] });
    });

    it('takes a kind where the field asks for one, and takes it back out on the same kind', () => {
        const target = fieldOf('effect.set_state', 'target');

        expect(
            valueAfterClick(
                target,
                { binding: '$trigger_furni' },
                { form: 'definition', pick: chair },
            ),
        ).toEqual({ definition: 77 });
        expect(
            valueAfterClick(
                target,
                { definition: 77 },
                { form: 'definition', pick: chair },
            ),
        ).toBeUndefined();
    });

    it('fills the older pick kinds the way their kind says: collect, or hold one', () => {
        const picks = fieldOf('trigger.player_step_on', 'furni');
        const tiles = fieldOf('selector.tiles', 'tiles');

        expect(
            valueAfterClick(picks, undefined, { form: 'furni', pick: chair }),
        ).toEqual([CHAIR_STORED]);
        expect(
            valueAfterClick(picks, [CHAIR_STORED], { form: 'furni', pick: chair }),
        ).toEqual([]);
        expect(
            valueAfterClick(tiles, [{ x: 1, y: 1 }], {
                form: 'tile',
                tile: { x: 1, y: 1 },
            }),
        ).toEqual([]);
        // a click of a form the kind does not take leaves the value alone
        expect(
            valueAfterClick(picks, [CHAIR_STORED], {
                form: 'tile',
                tile: { x: 1, y: 1 },
            }),
        ).toEqual([CHAIR_STORED]);
    });
});

describe('asEveryOfKind', () => {
    it('turns the pieces picked into their kind and a kind back into nothing to pick again', () => {
        expect(asEveryOfKind({ furni: [CHAIR_STORED] }, true)).toEqual({
            definition: 77,
        });
        expect(asEveryOfKind({ furni: [] }, true)).toEqual({ furni: [] });
        expect(asEveryOfKind({ definition: 77 }, false)).toBeUndefined();
        expect(asEveryOfKind({ tiles: [{ x: 1, y: 1 }] }, false)).toEqual({
            tiles: [{ x: 1, y: 1 }],
        });
    });
});
