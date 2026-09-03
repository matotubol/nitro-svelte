import type { WiredVocabulary } from '../wiredVocabulary';
import { parseVocabulary } from '../wiredVocabulary';

/*
 * A version-4 vocabulary in the server's own shape, small enough to read: two triggers,
 * three checks (one of them a group), two selections, four effects and the pause. The
 * common fields ride under `common`, the way WiredVocabulary.cs writes them; the effects
 * name what they act on through Subject fields (D-E28) and every produced binding carries
 * its sentence (D-E29).
 */
const field = (name: string, kind: string, extra: Record<string, unknown> = {}) => ({
    name,
    kind,
    label: name,
    labelKey: `wired.field.${name}`,
    required: false,
    ...extra,
});

const node = (
    type: string,
    kind: string,
    category: string,
    fields: unknown[],
    extra: Record<string, unknown> = {},
) => ({
    type,
    kind,
    category,
    cost: 'Trivial',
    costScope: 'PerFiring',
    title: type.slice(type.indexOf('.') + 1).replace(/_/g, ' '),
    titleKey: `wired.node.${type}.title`,
    description: `does ${type}`,
    descriptionKey: `wired.node.${type}.description`,
    ports: ['next'],
    produces: [],
    fields,
    ...extra,
});

export const VOCABULARY_JSON = JSON.stringify({
    version: 4,
    common: {
        Condition: [field('negate', 'Bool', { label: 'Not', default: false })],
        Effect: [field('delayMs', 'Duration', { label: 'Wait before', min: 0, default: 0 })],
    },
    nodes: [
        node('trigger.player_step_on', 'Trigger', 'Triggers', [field('furni', 'FurniPicks')], {
            produces: [
                { name: '$actor', kind: 'Entity', label: 'the player who stepped on it' },
                { name: '$trigger_furni', kind: 'Entity', label: 'the furniture stepped on' },
            ],
        }),
        node('trigger.signal', 'Trigger', 'Triggers', [field('name', 'Text', { required: true })]),
        node(
            'condition.variable_compare',
            'Condition',
            'Conditions',
            [
                field('variable', 'Variable', { required: true }),
                field('subject', 'Subject', { bindingKinds: ['Entity'], subjectForms: ['Binding', 'Furni', 'Players'] }),
                field('comparison', 'Choice', {
                    required: true,
                    default: 'Equal',
                    choices: ['Equal', 'GreaterThanOrEqual'],
                }),
                field('value', 'Int', { required: true }),
            ],
            { ports: ['true', 'false'] },
        ),
        node(
            'condition.count_compare',
            'Condition',
            'Conditions',
            [
                field('set', 'Binding', { required: true, bindingKinds: ['EntitySet', 'PositionSet'] }),
                field('comparison', 'Choice', { required: true, default: 'GreaterThanOrEqual', choices: ['Equal', 'GreaterThanOrEqual'] }),
                field('value', 'Int', { required: true, min: 0 }),
            ],
            { ports: ['true', 'false'] },
        ),
        node(
            'condition.any',
            'Condition',
            'Conditions',
            [field('conditions', 'NodeList', { required: true, nodeKinds: ['Condition'] })],
            { ports: ['true', 'false'] },
        ),
        node('selector.furni_picks', 'Selector', 'Selectors', [
            field('as', 'Binding', { required: true, produces: true, bindingKinds: ['EntitySet'] }),
            field('items', 'FurniPicks', { required: true }),
        ]),
        node('selector.players_on', 'Selector', 'Selectors', [
            field('as', 'Binding', { required: true, produces: true, bindingKinds: ['EntitySet'] }),
            field('furni', 'Binding', { required: true, bindingKinds: ['Entity', 'EntitySet'] }),
        ]),
        node('effect.relocate', 'Effect', 'Movement', [
            field('targets', 'Subject', {
                required: true,
                default: { binding: '$actor' },
                bindingKinds: ['Entity', 'EntitySet'],
                subjectForms: ['Binding', 'Furni', 'Players'],
            }),
            field('to', 'Subject', {
                required: true,
                bindingKinds: ['Entity', 'EntitySet', 'Position', 'PositionSet'],
                subjectForms: ['Binding', 'Furni', 'Tile', 'Tiles'],
            }),
            field('pick', 'Choice', { default: 'first', choices: ['first', 'random'] }),
        ]),
        node('effect.say', 'Effect', 'Communication', [
            field('speaker', 'Subject', { required: true, default: { binding: '$actor' }, bindingKinds: ['Entity'], subjectForms: ['Binding', 'Players'] }),
            field('text', 'Text', { required: true, max: 100 }),
        ]),
        node('effect.emit_signal', 'Effect', 'Communication', [field('name', 'Text', { required: true })]),
        node('effect.claim_variable', 'Effect', 'Variables', [field('variable', 'Variable', { required: true })], {
            ports: ['done', 'failed'],
        }),
        node('effect.set_variable', 'Effect', 'Variables', [
            field('variable', 'Variable', { required: true }),
            field('subject', 'Subject', { bindingKinds: ['Entity'], subjectForms: ['Binding', 'Furni', 'Players'] }),
            field('value', 'Decimal'),
            field('entity', 'Subject', { bindingKinds: ['Entity', 'EntitySet'], subjectForms: ['Binding', 'Furni', 'Players', 'Definition'] }),
        ]),
        node('selector.furni_by_variable', 'Selector', 'Selectors', [
            field('as', 'Binding', { required: true, produces: true, bindingKinds: ['EntitySet'] }),
            field('variable', 'Variable', { required: true }),
            field('comparison', 'Choice', { required: true, default: 'Equal', choices: ['Equal', 'NotEqual'] }),
            field('value', 'Decimal'),
            field('text', 'Text'),
            field('among', 'Subject', { bindingKinds: ['Entity', 'EntitySet'], subjectForms: ['Binding', 'Furni', 'Definition'] }),
        ]),
        node('control.delay', 'Control', 'Control', [field('ms', 'Duration', { required: true, min: 1 })], {
            ports: ['done'],
        }),
    ],
});

export const vocabulary = (): WiredVocabulary => {
    const parsed = parseVocabulary(VOCABULARY_JSON);

    if (!parsed) throw new Error('the fixture vocabulary does not parse');

    return parsed;
};
