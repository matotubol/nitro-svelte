import { describe, expect, it } from 'vitest';

import type { WiredDocument } from '../projection';
import { documentOf, parseDocument, projectProgram } from '../projection';

/*
 * The plan's own marathon-door document (turbo-cloud-wired.md), which is what the editor
 * has to be able to open, edit and save back without moving a single edge.
 */
const MARATHON: WiredDocument = {
    name: 'marathon door',
    nodes: [
        { key: 'enter', type: 'trigger.player_enter_room' },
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
            key: 'exits',
            type: 'selector.furni_picks',
            config: { as: '$exits', items: [{ furniId: 8812, x: 4, y: 9, z: 0 }] },
        },
        { key: 'wait', type: 'control.delay', config: { ms: 1000 } },
        {
            key: 'go',
            type: 'effect.relocate',
            config: { targets: '$actor', to: '$exits', pick: 'random' },
        },
    ],
    edges: [
        { from: 'enter', to: 'level' },
        { from: 'level', fromPort: 'true', to: 'exits' },
        { from: 'exits', to: 'wait' },
        { from: 'wait', fromPort: 'done', to: 'go' },
    ],
};

const project = (document: WiredDocument) => {
    const projection = projectProgram(document);

    if (!projection.ok) throw new Error(`refused: ${projection.reason}`);

    return projection.model;
};

/** Edges compared as a set of strings, because a chain fixes their order, not their listing. */
const edgeSet = (document: WiredDocument): string[] =>
    (document.edges ?? [])
        .map(edge => `${edge.from}:${edge.fromPort ?? 'next'}->${edge.to}`)
        .sort();

describe('wired projection', () => {
    it('reads a chain as triggers, leading gates and steps', () => {
        const model = project(MARATHON);

        expect(model.name).toBe('marathon door');
        expect(model.triggers.map(step => step.key)).toEqual(['enter']);
        expect(model.conditions.map(step => step.key)).toEqual(['level']);
        expect(model.steps.map(step => step.key)).toEqual(['exits', 'wait', 'go']);
        expect(model.steps[1].nextPort).toBe('done');
        expect(model.steps[0].config).toMatchObject({ as: '$exits' });
    });

    it('round-trips a document through the step list unchanged', () => {
        const back = documentOf(project(MARATHON));

        expect(back.name).toBe(MARATHON.name);
        expect((back.nodes ?? []).map(node => node.key).sort()).toEqual(
            (MARATHON.nodes ?? []).map(node => node.key).sort(),
        );
        expect(edgeSet(back)).toEqual(edgeSet(MARATHON));
        expect(projectProgram(back).ok).toBe(true);
    });

    it('nests what hangs off a refusal port and puts it back where it was', () => {
        const branching: WiredDocument = {
            name: 'gate',
            nodes: [
                { key: 'enter', type: 'trigger.player_enter_room' },
                { key: 'check', type: 'condition.chance', config: { percent: 50 } },
                { key: 'yes', type: 'effect.say', config: { text: 'in' } },
                { key: 'no', type: 'effect.say', config: { text: 'out' } },
            ],
            edges: [
                { from: 'enter', to: 'check' },
                { from: 'check', fromPort: 'true', to: 'yes' },
                { from: 'check', fromPort: 'false', to: 'no' },
            ],
        };

        const model = project(branching);

        // a gate that does something on its false port is a step, never a precondition
        expect(model.conditions).toHaveLength(0);
        expect(model.steps.map(step => step.key)).toEqual(['check', 'yes']);
        expect(model.steps[0].branchPort).toBe('false');
        expect(model.steps[0].branch.map(step => step.key)).toEqual(['no']);
        expect(edgeSet(documentOf(model))).toEqual(edgeSet(branching));
    });

    it('lets several triggers start the one chain', () => {
        const model = project({
            name: 'either',
            nodes: [
                { key: 'a', type: 'trigger.player_enter_room' },
                { key: 'b', type: 'trigger.player_say' },
                { key: 'do', type: 'effect.say' },
            ],
            edges: [
                { from: 'a', to: 'do' },
                { from: 'b', to: 'do' },
            ],
        });

        expect(model.triggers.map(step => step.key)).toEqual(['a', 'b']);
        expect(model.steps.map(step => step.key)).toEqual(['do']);
    });

    it('refuses a join between two steps', () => {
        const projection = projectProgram({
            nodes: [
                { key: 'enter', type: 'trigger.player_enter_room' },
                { key: 'one', type: 'effect.say' },
                { key: 'two', type: 'effect.say' },
                { key: 'both', type: 'effect.say' },
            ],
            edges: [
                { from: 'enter', to: 'one' },
                { from: 'one', to: 'both' },
                { from: 'two', to: 'both' },
            ],
        });

        expect(projection.ok).toBe(false);
        expect(projection.ok === false && projection.reason).toContain('both');
    });

    it('refuses a fork on one port and two triggers on two chains', () => {
        const forked = projectProgram({
            nodes: [
                { key: 'enter', type: 'trigger.player_enter_room' },
                { key: 'one', type: 'effect.say' },
                { key: 'two', type: 'effect.say' },
            ],
            edges: [
                { from: 'enter', to: 'one' },
                { from: 'enter', to: 'two' },
            ],
        });

        expect(forked.ok).toBe(false);
        expect(forked.ok === false && forked.reason).toContain('forks');

        const split = projectProgram({
            nodes: [
                { key: 'enter', type: 'trigger.player_enter_room' },
                { key: 'said', type: 'trigger.player_say' },
                { key: 'here', type: 'effect.say' },
                { key: 'there', type: 'effect.say' },
            ],
            edges: [
                { from: 'enter', to: 'here' },
                { from: 'said', to: 'there' },
            ],
        });

        expect(split.ok).toBe(false);
        expect(split.ok === false && split.reason).toContain('different chains');
    });

    it('refuses a loop rather than walking it forever', () => {
        const projection = projectProgram({
            nodes: [
                { key: 'enter', type: 'trigger.player_enter_room' },
                { key: 'one', type: 'effect.say' },
                { key: 'two', type: 'effect.say' },
            ],
            edges: [
                { from: 'enter', to: 'one' },
                { from: 'one', to: 'two' },
                { from: 'two', to: 'one' },
            ],
        });

        expect(projection.ok).toBe(false);
        expect(projection.ok === false && projection.reason).toContain('more than one');
    });

    it('refuses a duplicate node key', () => {
        const projection = projectProgram({
            nodes: [
                { key: 'same', type: 'trigger.player_enter_room' },
                { key: 'same', type: 'effect.say' },
            ],
            edges: [],
        });

        expect(projection.ok).toBe(false);
        expect(projection.ok === false && projection.reason).toContain('share the key');
    });

    it('reads a document only when it is a JSON object', () => {
        expect(parseDocument('{"name":"x"}')).toEqual({ name: 'x' });
        expect(parseDocument('[]')).toBeUndefined();
        expect(parseDocument('not json')).toBeUndefined();
    });
});
