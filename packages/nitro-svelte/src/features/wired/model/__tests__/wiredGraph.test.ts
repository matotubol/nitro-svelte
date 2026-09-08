import { describe, expect, it } from 'vitest';

import { bindingsAt, bindingsFor, labelOfBinding } from '../wiredBindings';
import type { WiredNode } from '../wiredDocument';
import {
    addNode,
    freshKey,
    moveNode,
    removalCount,
    removeNode,
    setConfig,
} from '../wiredGraph';
import { emptyProgram, typeInfoOf, writeDocument } from '../wiredLayout';
import { problemsOf } from '../wiredValidation';
import { vocabulary } from './vocabularyFixture';

const vocab = vocabulary();
const info = typeInfoOf(vocab);

const node = (
    key: string,
    type: string,
    config: Record<string, unknown> = {},
): WiredNode => ({
    key,
    type,
    override: false,
    config,
});

/** Builds the marathon door the way the script does: one placement at a time, in the author's order. */
const marathon = () => {
    let program = emptyProgram('marathon door');

    program = addNode(program, node('enter', 'trigger.player_step_on'), {
        at: 'trigger',
    });
    program = addNode(
        program,
        node('level', 'condition.variable_compare', {
            variable: 'lvl',
            comparison: 'GreaterThanOrEqual',
            value: 10,
        }),
        { at: 'end' },
    );
    program = addNode(
        program,
        node('go', 'effect.teleport_player', { to: { binding: '$exits' } }),
        { at: 'end' },
    );
    program = addNode(
        program,
        node('exits', 'selector.furni_picks', {
            as: '$exits',
            items: [{ furniId: 1 }],
        }),
        { at: 'before', key: 'go' },
    );
    program = addNode(program, node('sorry', 'effect.say', { text: 'no' }), {
        at: 'otherwise',
        ownerKey: 'level',
    });

    return program;
};

describe('addNode', () => {
    it('lands where the "+" was pressed: at the foot, before a block, after one, after a trigger', () => {
        let program = marathon();

        expect(program.shape.chain.map(item => item.key)).toEqual([
            'level',
            'exits',
            'go',
        ]);

        program = addNode(program, node('shout', 'effect.say', { text: 'go' }), {
            at: 'after',
            key: 'level',
        });

        expect(program.shape.chain.map(item => item.key)).toEqual([
            'level',
            'shout',
            'exits',
            'go',
        ]);

        program = addNode(program, node('first', 'effect.say', { text: 'first' }), {
            at: 'after',
            key: 'enter',
        });

        expect(program.shape.chain.map(item => item.key)).toEqual([
            'first',
            'level',
            'shout',
            'exits',
            'go',
        ]);
    });

    it('puts an otherwise node under its owner and a member inside its group', () => {
        let program = marathon();

        program = addNode(program, node('any', 'condition.any'), { at: 'end' });
        program = addNode(
            program,
            node('a', 'condition.count_compare', { set: '$exits', value: 1 }),
            { at: 'member', groupKey: 'any' },
        );

        const any = program.shape.chain.find(item => item.key === 'any');

        expect(any?.members.map(item => item.key)).toEqual(['a']);
        expect(
            program.shape.chain
                .find(item => item.key === 'level')
                ?.otherwise.map(item => item.key),
        ).toEqual(['sorry']);
        expect(
            writeDocument(program, info).nodes?.find(
                candidate => candidate.key === 'any',
            )?.config,
        ).toEqual({ conditions: ['a'] });
    });

    it('inserts inside an otherwise chain and a group when the block sits there', () => {
        let program = marathon();

        program = addNode(program, node('again', 'effect.say', { text: 'again' }), {
            at: 'before',
            key: 'sorry',
        });

        expect(program.shape.chain[0].otherwise.map(item => item.key)).toEqual([
            'again',
            'sorry',
        ]);
    });

    it('gives a fresh key from the type, numbered when the stem is taken', () => {
        const program = marathon();

        expect(freshKey(program, 'effect.say')).toBe('say');
        expect(
            freshKey(
                addNode(program, node('say', 'effect.say'), { at: 'end' }),
                'effect.say',
            ),
        ).toBe('say-2');
    });
});

describe('removeNode', () => {
    it("heals the chain, takes the otherwise chain with its owner, and lifts a group's members", () => {
        let program = marathon();

        expect(removalCount(program, 'level')).toBe(1);

        program = removeNode(program, 'level');

        expect(program.shape.chain.map(item => item.key)).toEqual(['exits', 'go']);
        expect(program.nodes.map(candidate => candidate.key)).not.toContain('sorry');

        program = addNode(program, node('any', 'condition.any'), { at: 'end' });
        program = addNode(program, node('a', 'condition.count_compare'), {
            at: 'member',
            groupKey: 'any',
        });
        program = removeNode(program, 'any');

        expect(program.shape.chain.map(item => item.key)).toEqual(['exits', 'go', 'a']);
    });

    it('removes a trigger', () => {
        const program = removeNode(marathon(), 'enter');

        expect(program.shape.triggers).toEqual([]);
        expect(program.nodes.map(candidate => candidate.key)).not.toContain('enter');
    });
});

describe('moveNode', () => {
    it('moves among its neighbours whatever their family, and stops at the ends', () => {
        let program = marathon();

        program = moveNode(program, 'go', -1);

        expect(program.shape.chain.map(item => item.key)).toEqual([
            'level',
            'go',
            'exits',
        ]);

        program = moveNode(program, 'go', -1);

        expect(program.shape.chain.map(item => item.key)).toEqual([
            'go',
            'level',
            'exits',
        ]);
        expect(moveNode(program, 'go', -1)).toBe(program);
    });

    it('moves inside an otherwise chain and among triggers', () => {
        let program = marathon();

        program = addNode(program, node('again', 'effect.say', { text: 'again' }), {
            at: 'otherwise',
            ownerKey: 'level',
        });
        program = moveNode(program, 'again', -1);

        expect(program.shape.chain[0].otherwise.map(item => item.key)).toEqual([
            'again',
            'sorry',
        ]);

        program = addNode(program, node('lap', 'trigger.signal'), { at: 'trigger' });
        program = moveNode(program, 'lap', -1);

        expect(program.shape.triggers).toEqual(['lap', 'enter']);
    });
});

describe('bindingsAt', () => {
    it("offers the triggers' bindings and the chain before the node, and nothing after", () => {
        const program = marathon();

        expect(bindingsAt(program, 'level', vocab).map(option => option.name)).toEqual([
            '$actor',
            '$trigger_furni',
        ]);
        expect(bindingsAt(program, 'go', vocab).map(option => option.name)).toEqual([
            '$actor',
            '$trigger_furni',
            '$exits',
        ]);
        expect(bindingsAt(program, 'enter', vocab)).toEqual([]);
    });

    it('says a binding the way its producer does (D-E29)', () => {
        const offered = bindingsAt(marathon(), 'go', vocab);

        expect(labelOfBinding(offered, '$actor')).toBe('the player who stepped on it');
        expect(labelOfBinding(offered, '$exits')).toBe('furni picks · $exits');
        expect(labelOfBinding(offered, '$nobody')).toBe('$nobody');
    });

    it("lets an otherwise node see its owner's upstream and a member see the group's", () => {
        let program = marathon();

        program = addNode(program, node('any', 'condition.any'), { at: 'end' });
        program = addNode(program, node('a', 'condition.count_compare'), {
            at: 'member',
            groupKey: 'any',
        });

        expect(bindingsAt(program, 'sorry', vocab).map(option => option.name)).toEqual([
            '$actor',
            '$trigger_furni',
        ]);
        expect(bindingsAt(program, 'a', vocab).map(option => option.name)).toEqual([
            '$actor',
            '$trigger_furni',
            '$exits',
        ]);
        expect(
            bindingsFor(bindingsAt(program, 'a', vocab), ['EntitySet']).map(
                option => option.name,
            ),
        ).toEqual(['$exits']);
    });
});

describe('problemsOf', () => {
    it('says what the compiler would refuse, on the node it is about', () => {
        let program = marathon();

        program = setConfig(program, 'go', {
            who: { binding: '$nobody' },
            to: { tiles: [] },
        });
        program = addNode(program, node('mute', 'effect.say', { speaker: '$actor' }), {
            at: 'end',
        });
        program = addNode(program, node('any', 'condition.any'), { at: 'end' });
        program = addNode(
            program,
            node('odd', 'effect.say', { speaker: { tile: { x: 1, y: 2 } }, text: 'x' }),
            { at: 'end' },
        );
        program = addNode(
            program,
            node('old', 'effect.move_furni', {
                furni: { players: [7] },
                to: { tiles: [{ x: 1, y: 1 }] },
            }),
            { at: 'end' },
        );

        const problems = problemsOf(program, vocab);

        expect(problems).toContainEqual({
            nodeKey: 'go',
            message: 'who: nothing before this produces $nobody',
        });
        expect(problems).toContainEqual({
            nodeKey: 'go',
            message: 'to must pick at least one tile',
        });
        expect(problems).toContainEqual({ nodeKey: 'mute', message: 'text: needed' });
        expect(problems).toContainEqual({
            nodeKey: 'any',
            message: 'conditions: nothing inside yet',
        });
        expect(problems).toContainEqual({
            nodeKey: 'odd',
            message: 'speaker cannot be tiles picked in the room; it takes a binding',
        });
        // players picked by an older version are shown, and refused whatever the field lists (D-E37)
        expect(problems).toContainEqual({
            nodeKey: 'old',
            message:
                'furni cannot be players picked in the room; it takes a binding, furniture picked in the room',
        });
        expect(problems.filter(problem => problem.nodeKey === 'level')).toEqual([]);
    });

    it('accepts a subject picked in the room where the field allows it, one tile spelled the old way included', () => {
        const program = setConfig(marathon(), 'go', {
            who: { binding: '$actor' },
            to: { tile: { x: 4, y: 5 } },
        });

        expect(
            problemsOf(program, vocab).filter(problem => problem.nodeKey === 'go'),
        ).toEqual([]);
    });

    it('asks for a trigger and flags a type it does not know', () => {
        const program = addNode(emptyProgram('x'), node('odd', 'effect.new_thing'), {
            at: 'end',
        });

        expect(problemsOf(program, vocab)).toEqual([
            { nodeKey: '', message: 'Needs a trigger' },
            { nodeKey: 'odd', message: 'Unknown component effect.new_thing' },
        ]);
    });
});
