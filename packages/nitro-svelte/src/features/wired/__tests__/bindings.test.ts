import { describe, expect, it } from 'vitest';

import { bindingsAt, bindingsFor } from '../bindings';
import type { WiredProgramModel, WiredStep } from '../projection';
import type { WiredNodeType, WiredVocabulary } from '../vocabulary';

/*
 * A binding field is a dropdown of what actually exists where the step sits (D-W23), so
 * the answer has to be exactly what the frame carries there — the triggers' own bindings,
 * everything named ahead of the step, and, inside a refusal branch, the step the branch
 * hangs off. A `$name` a step below cannot see is a compile refusal the author would only
 * meet on save.
 */

const nodeType = (over: Partial<WiredNodeType> & { type: string }): WiredNodeType => ({
    kind: 'Effect',
    category: 'Movement',
    cost: 'Trivial',
    costScope: 'PerFiring',
    title: over.type,
    titleKey: over.type,
    description: undefined,
    descriptionKey: undefined,
    ports: ['next'],
    produces: [],
    fields: [],
    ...over,
});

const VOCABULARY: WiredVocabulary = {
    version: 2,
    nodes: [
        nodeType({
            type: 'trigger.player_step_on',
            kind: 'Trigger',
            category: 'Triggers',
            title: 'Player steps on',
            produces: [
                { name: '$actor', kind: 'Entity' },
                { name: '$trigger_furni', kind: 'Entity' },
            ],
        }),
        nodeType({
            type: 'selector.furni_picks',
            kind: 'Selector',
            category: 'Selectors',
            title: 'These pieces of furniture',
            fields: [
                {
                    name: 'as',
                    kind: 'Binding',
                    label: 'Call it',
                    labelKey: 'as',
                    help: undefined,
                    helpKey: undefined,
                    required: true,
                    min: undefined,
                    max: undefined,
                    defaultValue: undefined,
                    choices: [],
                    bindingKinds: ['EntitySet'],
                    produces: true,
                },
            ],
        }),
        nodeType({ type: 'effect.relocate', title: 'Teleport' }),
    ],
};

const step = (
    key: string,
    type: string,
    config: Record<string, unknown> = {},
): WiredStep => ({
    key,
    type,
    override: false,
    config,
    nextPort: 'next',
    branchPort: undefined,
    branch: [],
});

const model = (): WiredProgramModel => ({
    name: 'door',
    triggers: [step('enter', 'trigger.player_step_on')],
    conditions: [],
    steps: [
        step('exits', 'selector.furni_picks', { as: '$exits' }),
        step('go', 'effect.relocate'),
    ],
});

describe('wired bindings', () => {
    it('offers a step the triggers own bindings and everything named ahead of it', () => {
        const options = bindingsAt(model(), 'go', VOCABULARY);

        expect(options.map(option => option.name)).toEqual([
            '$actor',
            '$trigger_furni',
            '$exits',
        ]);
        expect(options.find(option => option.name === '$exits')).toMatchObject({
            kind: 'EntitySet',
            from: 'These pieces of furniture',
        });
    });

    it('does not offer a selection to the step that has not made it yet', () => {
        const options = bindingsAt(model(), 'exits', VOCABULARY);

        expect(options.map(option => option.name)).toEqual([
            '$actor',
            '$trigger_furni',
        ]);
    });

    it('offers a trigger nothing: it is what fills the frame, not what reads it', () => {
        expect(bindingsAt(model(), 'enter', VOCABULARY)).toEqual([]);
    });

    it('reaches a refusal branch through the step it hangs off', () => {
        const branching = model();
        const gate = step('gate', 'selector.furni_picks', { as: '$maybe' });

        branching.steps = [
            {
                ...gate,
                branchPort: 'false',
                branch: [step('rescue', 'effect.relocate')],
            },
        ];

        expect(bindingsAt(branching, 'rescue', VOCABULARY).map(o => o.name)).toEqual([
            '$actor',
            '$trigger_furni',
            '$maybe',
        ]);
    });

    it('names a selection only once even when two steps declare it', () => {
        const twice = model();

        twice.steps = [
            step('exits', 'selector.furni_picks', { as: '$exits' }),
            step('more', 'selector.furni_picks', { as: '$exits' }),
            step('go', 'effect.relocate'),
        ];

        const names = bindingsAt(twice, 'go', VOCABULARY).map(option => option.name);

        expect(names.filter(name => name === '$exits')).toHaveLength(1);
    });

    it('says nothing about a node type it has never heard of', () => {
        const unknown = model();

        unknown.steps = [
            step('mystery', 'effect.from_a_plugin'),
            step('go', 'effect.relocate'),
        ];

        expect(bindingsAt(unknown, 'go', VOCABULARY).map(o => o.name)).toEqual([
            '$actor',
            '$trigger_furni',
        ]);
    });

    it('filters to what a field accepts, and a field naming no kinds accepts every one', () => {
        const options = bindingsAt(model(), 'go', VOCABULARY);

        expect(bindingsFor(options, ['EntitySet']).map(o => o.name)).toEqual([
            '$exits',
        ]);
        expect(bindingsFor(options, []).map(o => o.name)).toHaveLength(3);
    });
});
