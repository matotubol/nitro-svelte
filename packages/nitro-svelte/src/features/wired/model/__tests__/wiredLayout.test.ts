import { describe, expect, it } from 'vitest';

import type { WiredDocument } from '../wiredDocument';
import { readProgram, typeInfoOf, writeDocument } from '../wiredLayout';
import { vocabulary } from './vocabularyFixture';

const info = typeInfoOf(vocabulary());

/** The plan's marathon door: enter → check → select → wait → teleport, the check's fail path says so. */
const MARATHON: WiredDocument = {
    name: 'marathon door',
    nodes: [
        {
            key: 'enter',
            type: 'trigger.player_step_on',
            config: { furni: [{ furniId: 1 }] },
        },
        { key: 'lap', type: 'trigger.signal', config: { name: 'marathon_lap' } },
        {
            key: 'level',
            type: 'condition.variable_compare',
            config: {
                variable: 'marathon_level',
                subject: '$actor',
                comparison: 'GreaterThanOrEqual',
                value: 10,
            },
        },
        {
            key: 'sorry',
            type: 'effect.say',
            config: { speaker: '$actor', text: 'Not yet' },
        },
        {
            key: 'exits',
            type: 'selector.furni_picks',
            config: { as: '$exits', items: [{ furniId: 7 }] },
        },
        { key: 'wait', type: 'control.delay', config: { ms: 1000 } },
        {
            key: 'go',
            type: 'effect.teleport_player',
            config: { to: { binding: '$exits' }, pick: 'Random' },
        },
    ],
    edges: [
        { from: 'enter', to: 'level' },
        { from: 'lap', fromPort: 'next', to: 'level' },
        { from: 'level', fromPort: 'true', to: 'exits' },
        { from: 'level', fromPort: 'false', to: 'sorry' },
        { from: 'exits', to: 'wait' },
        { from: 'wait', fromPort: 'done', to: 'go' },
    ],
};

const read = (document: WiredDocument) => {
    const reading = readProgram(document, info);

    if (!reading.ok) throw new Error(reading.reason);

    return reading.program;
};

const refusal = (document: WiredDocument): string => {
    const reading = readProgram(document, info);

    return reading.ok ? '' : reading.reason;
};

describe('readProgram', () => {
    it('reads a chain into triggers, a chain and an otherwise branch', () => {
        const program = read(MARATHON);

        expect(program.shape.triggers).toEqual(['enter', 'lap']);
        expect(program.shape.chain.map(item => item.key)).toEqual([
            'level',
            'exits',
            'wait',
            'go',
        ]);
        expect(program.shape.chain[0].otherwise.map(item => item.key)).toEqual([
            'sorry',
        ]);
    });

    it('reads a check after an effect as the author wrote it (D-E30)', () => {
        const program = read({
            nodes: [
                { key: 't', type: 'trigger.signal' },
                { key: 'a', type: 'effect.say', config: { text: 'first' } },
                {
                    key: 'c',
                    type: 'condition.variable_compare',
                    config: { variable: 'v', value: 1 },
                },
                { key: 'b', type: 'effect.say', config: { text: 'second' } },
            ],
            edges: [
                { from: 't', to: 'a' },
                { from: 'a', to: 'c' },
                { from: 'c', fromPort: 'true', to: 'b' },
            ],
        });

        expect(program.shape.chain.map(item => item.key)).toEqual(['a', 'c', 'b']);
    });

    it('reads a check group as members off the chain, nested to depth', () => {
        const program = read({
            nodes: [
                { key: 't', type: 'trigger.signal', config: { name: 'x' } },
                {
                    key: 'any',
                    type: 'condition.any',
                    config: { conditions: ['a', 'inner'] },
                },
                {
                    key: 'a',
                    type: 'condition.variable_compare',
                    config: { variable: 'v', value: 1 },
                },
                { key: 'inner', type: 'condition.any', config: { conditions: ['b'] } },
                {
                    key: 'b',
                    type: 'condition.variable_compare',
                    config: { variable: 'w', value: 2 },
                },
                { key: 'e', type: 'effect.say', config: { text: 'hi' } },
            ],
            edges: [
                { from: 't', to: 'any' },
                { from: 'any', fromPort: 'true', to: 'e' },
            ],
        });

        const group = program.shape.chain[0];

        expect(group.members.map(item => item.key)).toEqual(['a', 'inner']);
        expect(group.members[1].members.map(item => item.key)).toEqual(['b']);
        expect(program.shape.chain.map(item => item.key)).toEqual(['any', 'e']);
    });

    it('reads an empty document and one with triggers only', () => {
        expect(read({}).shape).toEqual({ triggers: [], chain: [] });

        const program = read({ nodes: [{ key: 't', type: 'trigger.signal' }] });

        expect(program.shape.triggers).toEqual(['t']);
        expect(program.shape.chain).toEqual([]);
    });

    it('reads a chain no trigger points at, when it has one start', () => {
        const program = read({
            nodes: [
                { key: 'a', type: 'effect.say' },
                { key: 'b', type: 'effect.say' },
            ],
            edges: [{ from: 'a', to: 'b' }],
        });

        expect(program.shape.chain.map(item => item.key)).toEqual(['a', 'b']);
    });

    it("hangs a failed effect's otherwise chain off it, and nests one inside the other", () => {
        const program = read({
            nodes: [
                { key: 't', type: 'trigger.signal' },
                {
                    key: 'claim',
                    type: 'effect.claim_variable',
                    config: { variable: 'v' },
                },
                { key: 'won', type: 'effect.say', config: { text: 'mine' } },
                { key: 'lost', type: 'effect.say', config: { text: 'taken' } },
                {
                    key: 'again',
                    type: 'effect.claim_variable',
                    config: { variable: 'w' },
                },
                { key: 'twice', type: 'effect.say', config: { text: 'twice' } },
            ],
            edges: [
                { from: 't', to: 'claim' },
                { from: 'claim', fromPort: 'done', to: 'won' },
                { from: 'claim', fromPort: 'failed', to: 'lost' },
                { from: 'lost', to: 'again' },
                { from: 'again', fromPort: 'failed', to: 'twice' },
            ],
        });

        const claim = program.shape.chain[0];

        expect(claim.otherwise.map(item => item.key)).toEqual(['lost', 'again']);
        expect(claim.otherwise[1].otherwise.map(item => item.key)).toEqual(['twice']);
    });

    it('refuses the shapes a script cannot tell the truth about, naming the node', () => {
        const trigger = { key: 't', type: 'trigger.signal' };
        const say = (key: string) => ({ key, type: 'effect.say' });

        expect(
            refusal({
                nodes: [trigger, say('a'), say('b')],
                edges: [
                    { from: 't', to: 'a' },
                    { from: 't', to: 'b' },
                ],
            }),
        ).toContain('"t" forks');
        expect(
            refusal({
                nodes: [trigger, say('a'), say('b')],
                edges: [
                    { from: 't', to: 'a' },
                    { from: 'a', to: 'b' },
                    { from: 'b', to: 'a' },
                ],
            }),
        ).toContain('"a" is reached twice');
        expect(
            refusal({
                nodes: [trigger, say('a'), say('b')],
                edges: [{ from: 't', to: 'a' }],
            }),
        ).toContain('"b" is not on the chain');
        expect(
            refusal({
                nodes: [
                    trigger,
                    { key: 'u', type: 'trigger.signal' },
                    say('a'),
                    say('b'),
                ],
                edges: [
                    { from: 't', to: 'a' },
                    { from: 'u', to: 'b' },
                ],
            }),
        ).toContain('do not all start the same chain');
        expect(refusal({ nodes: [say('a'), say('b')], edges: [] })).toContain(
            'both start a chain',
        );
        expect(refusal({ nodes: [trigger, say('a'), say('a')], edges: [] })).toContain(
            'share the key "a"',
        );
        expect(
            refusal({
                nodes: [
                    trigger,
                    { key: 'g', type: 'condition.any', config: { conditions: ['g'] } },
                ],
                edges: [{ from: 't', to: 'g' }],
            }),
        ).toContain('names itself');
        expect(
            refusal({
                nodes: [
                    trigger,
                    { key: 'g', type: 'condition.any', config: { conditions: ['a'] } },
                    say('a'),
                ],
                edges: [{ from: 't', to: 'g' }],
            }),
        ).toContain('"a" is not a check');
    });
});

describe('writeDocument', () => {
    it('writes every edge back from the shape and survives a round trip', () => {
        const program = read(MARATHON);
        const written = writeDocument(program, info);

        expect(written.name).toBe('marathon door');
        expect(written.edges).toEqual([
            { from: 'enter', fromPort: 'next', to: 'level' },
            { from: 'lap', fromPort: 'next', to: 'level' },
            { from: 'level', fromPort: 'false', to: 'sorry' },
            { from: 'level', fromPort: 'true', to: 'exits' },
            { from: 'exits', fromPort: 'next', to: 'wait' },
            { from: 'wait', fromPort: 'done', to: 'go' },
        ]);
        expect(read(written).shape).toEqual(program.shape);
    });

    it("writes a group's members into its config and nothing else about them", () => {
        const program = read({
            nodes: [
                { key: 't', type: 'trigger.signal' },
                { key: 'any', type: 'condition.any', config: { conditions: ['a'] } },
                {
                    key: 'a',
                    type: 'condition.variable_compare',
                    config: { variable: 'v', value: 1 },
                },
            ],
            edges: [{ from: 't', to: 'any' }],
        });

        const written = writeDocument(program, info);

        expect(written.nodes?.find(node => node.key === 'any')?.config).toEqual({
            conditions: ['a'],
        });
        expect(written.edges).toEqual([{ from: 't', fromPort: 'next', to: 'any' }]);
    });

    it('drops an empty config and writes override only when it is set', () => {
        const written = writeDocument(
            read({
                nodes: [
                    { key: 't', type: 'trigger.signal', override: true },
                    { key: 'u', type: 'trigger.signal', config: {} },
                ],
            }),
            info,
        );

        expect(written.nodes).toEqual([
            { key: 't', type: 'trigger.signal', override: true },
            { key: 'u', type: 'trigger.signal' },
        ]);
    });
});
