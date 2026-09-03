import { describe, expect, it } from 'vitest';

import { bindingsAt, bindingsFor } from '../wiredBindings';
import type { WiredNode } from '../wiredDocument';
import { addNode, freshKey, moveNode, removalCount, removeNode, setConfig } from '../wiredGraph';
import { boardOf, emptyProgram, typeInfoOf, writeDocument } from '../wiredLayout';
import { problemsOf } from '../wiredValidation';
import { vocabulary } from './vocabularyFixture';

const vocab = vocabulary();
const info = typeInfoOf(vocab);

const node = (key: string, type: string, config: Record<string, unknown> = {}): WiredNode => ({
    key,
    type,
    override: false,
    config,
});

/** Builds the marathon door the way the board does: one placement at a time. */
const marathon = () => {
    let program = emptyProgram('marathon door');

    program = addNode(program, node('enter', 'trigger.player_step_on'), { at: 'trigger' }, info);
    program = addNode(program, node('go', 'effect.relocate', { targets: '$actor', to: '$exits' }), { at: 'chain' }, info);
    program = addNode(program, node('level', 'condition.variable_compare', { variable: 'lvl', comparison: 'GreaterThanOrEqual', value: 10 }), { at: 'chain' }, info);
    program = addNode(program, node('exits', 'selector.furni_picks', { as: '$exits', items: [{ furniId: 1 }] }), { at: 'chain' }, info);
    program = addNode(program, node('sorry', 'effect.say', { text: 'no' }), { at: 'otherwise', ownerKey: 'level' }, info);

    return program;
};

describe('addNode', () => {
    it('lands gates before the effects and effects at the end, whatever the order of placing', () => {
        const chain = marathon().shape.chain.map(item => item.key);

        expect(chain).toEqual(['level', 'exits', 'go']);
    });

    it('puts an otherwise node under its owner and a member inside its group', () => {
        let program = marathon();

        program = addNode(program, node('any', 'condition.any'), { at: 'chain' }, info);
        program = addNode(program, node('a', 'condition.count_compare', { set: '$exits', value: 1 }), { at: 'member', groupKey: 'any' }, info);

        const any = program.shape.chain.find(item => item.key === 'any');

        expect(any?.members.map(item => item.key)).toEqual(['a']);
        expect(program.shape.chain.find(item => item.key === 'level')?.otherwise.map(item => item.key)).toEqual(['sorry']);
        expect(writeDocument(program, info).nodes?.find(candidate => candidate.key === 'any')?.config).toEqual({ conditions: ['a'] });
    });

    it('gives a fresh key from the type, numbered when the stem is taken', () => {
        const program = marathon();

        expect(freshKey(program, 'effect.say')).toBe('say');
        expect(freshKey(addNode(program, node('say', 'effect.say'), { at: 'chain' }, info), 'effect.say')).toBe('say-2');
    });
});

describe('removeNode', () => {
    it('heals the chain, takes the otherwise chain with its owner, and lifts a group\'s members', () => {
        let program = marathon();

        expect(removalCount(program, 'level')).toBe(1);

        program = removeNode(program, 'level');

        expect(program.shape.chain.map(item => item.key)).toEqual(['exits', 'go']);
        expect(program.nodes.map(candidate => candidate.key)).not.toContain('sorry');

        program = addNode(program, node('any', 'condition.any'), { at: 'chain' }, info);
        program = addNode(program, node('a', 'condition.count_compare'), { at: 'member', groupKey: 'any' }, info);
        program = removeNode(program, 'any');

        expect(program.shape.chain.map(item => item.key)).toEqual(['exits', 'a', 'go']);
    });

    it('removes a trigger', () => {
        const program = removeNode(marathon(), 'enter');

        expect(program.shape.triggers).toEqual([]);
        expect(program.nodes.map(candidate => candidate.key)).not.toContain('enter');
    });
});

describe('moveNode', () => {
    it('moves among the nodes of its own column and leaves the other columns be', () => {
        let program = marathon();

        program = addNode(program, node('shout', 'effect.say', { text: 'go' }), { at: 'chain' }, info);

        expect(program.shape.chain.map(item => item.key)).toEqual(['level', 'exits', 'go', 'shout']);

        program = moveNode(program, 'shout', -1, info);

        expect(program.shape.chain.map(item => item.key)).toEqual(['level', 'exits', 'shout', 'go']);

        // the first effect has nothing of its column above it: the selector stays put
        expect(moveNode(program, 'shout', -1, info).shape.chain.map(item => item.key)).toEqual(['level', 'exits', 'shout', 'go']);
    });

    it('moves inside an otherwise chain and among triggers', () => {
        let program = marathon();

        program = addNode(program, node('again', 'effect.say', { text: 'again' }), { at: 'otherwise', ownerKey: 'level' }, info);
        program = moveNode(program, 'again', -1, info);

        expect(program.shape.chain[0].otherwise.map(item => item.key)).toEqual(['again', 'sorry']);

        program = addNode(program, node('lap', 'trigger.signal'), { at: 'trigger' }, info);
        program = moveNode(program, 'lap', -1, info);

        expect(program.shape.triggers).toEqual(['lap', 'enter']);
    });
});

describe('bindingsAt', () => {
    it('offers the triggers\' bindings and the chain before the node, and nothing after', () => {
        const program = marathon();

        expect(bindingsAt(program, 'level', vocab).map(option => option.name)).toEqual(['$actor', '$trigger_furni']);
        expect(bindingsAt(program, 'go', vocab).map(option => option.name)).toEqual(['$actor', '$trigger_furni', '$exits']);
        expect(bindingsAt(program, 'enter', vocab)).toEqual([]);
    });

    it('lets an otherwise node see its owner\'s upstream and a member see the group\'s', () => {
        let program = marathon();

        program = addNode(program, node('any', 'condition.any'), { at: 'chain' }, info);
        program = addNode(program, node('a', 'condition.count_compare'), { at: 'member', groupKey: 'any' }, info);

        expect(bindingsAt(program, 'sorry', vocab).map(option => option.name)).toEqual(['$actor', '$trigger_furni']);
        expect(bindingsAt(program, 'a', vocab).map(option => option.name)).toEqual(['$actor', '$trigger_furni', '$exits']);
        expect(bindingsFor(bindingsAt(program, 'a', vocab), ['EntitySet']).map(option => option.name)).toEqual(['$exits']);
    });
});

describe('problemsOf', () => {
    it('says what the compiler would refuse, on the node it is about', () => {
        let program = marathon();

        program = setConfig(program, 'go', { targets: '$nobody' });
        program = addNode(program, node('mute', 'effect.say', { speaker: '$actor' }), { at: 'chain' }, info);
        program = addNode(program, node('any', 'condition.any'), { at: 'chain' }, info);

        const problems = problemsOf(program, vocab);

        expect(problems).toContainEqual({ nodeKey: 'go', message: 'targets: nothing before this produces $nobody' });
        expect(problems).toContainEqual({ nodeKey: 'mute', message: 'text: needed' });
        expect(problems).toContainEqual({ nodeKey: 'any', message: 'conditions: nothing inside yet' });
        expect(problems.filter(problem => problem.nodeKey === 'level')).toEqual([]);
    });

    it('asks for a trigger and flags a type it does not know', () => {
        const program = addNode(emptyProgram('x'), node('odd', 'effect.new_thing'), { at: 'chain' }, info);

        expect(problemsOf(program, vocab)).toEqual([
            { nodeKey: '', message: 'Needs a trigger' },
            { nodeKey: 'odd', message: 'Unknown component effect.new_thing' },
        ]);
        expect(boardOf(program, info).effects.map(item => item.key)).toEqual(['odd']);
    });
});
