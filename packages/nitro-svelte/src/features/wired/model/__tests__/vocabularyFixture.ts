import type { WiredVocabulary } from '../wiredVocabulary';
import { parseVocabulary } from '../wiredVocabulary';

/*
 * A version-5 vocabulary in the server's own shape, small enough to read: two triggers,
 * three checks (one of them a group), three selections, the round-7 movement family
 * (D-E36) and a few older effects, and the pause. The common fields ride under `common`,
 * the way WiredVocabulary.cs writes them; every node carries a category (D-E42); the
 * effects name what they act on through Subject fields (D-E28) whose forms never say
 * one tile or players (D-E37); the fields a dialog folds away say `advanced` (D-E39);
 * every produced binding carries its sentence (D-E29).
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

const HEADINGS = [
    'North',
    'NorthEast',
    'East',
    'SouthEast',
    'South',
    'SouthWest',
    'West',
    'NorthWest',
    'Random',
    'AwayFromPlayer',
    'TowardPlayer',
];

/** The advanced fields every mover shares: how it travels, and how a destination set is narrowed. */
const travel = () => [
    field('style', 'Choice', {
        advanced: true,
        default: 'Slide',
        choices: ['Instant', 'Slide'],
    }),
    field('durationMs', 'Duration', {
        advanced: true,
        min: 1,
        max: 10000,
        default: 400,
    }),
    field('easing', 'Choice', {
        advanced: true,
        default: 'Linear',
        choices: ['Linear', 'Smooth', 'Bounce'],
    }),
];

export const VOCABULARY_JSON = JSON.stringify({
    version: 5,
    common: {
        Condition: [field('negate', 'Bool', { label: 'Not', default: false })],
        Effect: [
            field('delayMs', 'Duration', { label: 'Wait before', min: 0, default: 0 }),
        ],
    },
    nodes: [
        node(
            'trigger.player_step_on',
            'Trigger',
            'Furniture',
            [field('furni', 'FurniPicks')],
            {
                produces: [
                    {
                        name: '$actor',
                        kind: 'Entity',
                        label: 'the player who stepped on it',
                    },
                    {
                        name: '$trigger_furni',
                        kind: 'Entity',
                        label: 'the furniture stepped on',
                    },
                ],
            },
        ),
        node('trigger.signal', 'Trigger', 'Signal', [
            field('name', 'Text', { required: true }),
        ]),
        node(
            'condition.variable_compare',
            'Condition',
            'Variable',
            [
                field('variable', 'Variable', { required: true }),
                field('subject', 'Subject', {
                    bindingKinds: ['Entity'],
                    subjectForms: ['Binding', 'Furni'],
                }),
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
            'Filter',
            [
                field('set', 'Binding', {
                    required: true,
                    bindingKinds: ['EntitySet', 'PositionSet'],
                }),
                field('comparison', 'Choice', {
                    required: true,
                    default: 'GreaterThanOrEqual',
                    choices: ['Equal', 'GreaterThanOrEqual'],
                }),
                field('value', 'Int', { required: true, min: 0 }),
            ],
            { ports: ['true', 'false'] },
        ),
        node(
            'condition.any',
            'Condition',
            'Flow',
            [
                field('conditions', 'NodeList', {
                    required: true,
                    nodeKinds: ['Condition'],
                }),
            ],
            { ports: ['true', 'false'] },
        ),
        node('selector.furni_picks', 'Selector', 'Furniture', [
            field('as', 'Binding', {
                required: true,
                produces: true,
                bindingKinds: ['EntitySet'],
            }),
            field('items', 'FurniPicks', { required: true }),
        ]),
        node('selector.players_on', 'Selector', 'Player', [
            field('as', 'Binding', {
                required: true,
                produces: true,
                bindingKinds: ['EntitySet'],
            }),
            field('furni', 'Subject', {
                required: true,
                default: { binding: '$trigger_furni' },
                bindingKinds: ['Entity', 'EntitySet'],
                subjectForms: ['Binding', 'Furni', 'Definition'],
            }),
        ]),
        node('selector.tiles', 'Selector', 'Room', [
            field('as', 'Binding', {
                required: true,
                produces: true,
                bindingKinds: ['PositionSet'],
            }),
            field('tiles', 'TileSet', { required: true }),
        ]),
        node('effect.teleport_player', 'Effect', 'Player', [
            field('to', 'Subject', {
                required: true,
                bindingKinds: ['Entity', 'EntitySet', 'Position', 'PositionSet'],
                subjectForms: ['Binding', 'Furni', 'Tiles'],
            }),
            field('who', 'Subject', {
                advanced: true,
                default: { binding: '$actor' },
                bindingKinds: ['Entity', 'EntitySet'],
                subjectForms: ['Binding'],
            }),
            field('pick', 'Choice', {
                advanced: true,
                default: 'First',
                choices: ['First', 'Random'],
            }),
            field('style', 'Choice', {
                advanced: true,
                default: 'Instant',
                choices: ['Instant', 'Slide'],
            }),
            field('durationMs', 'Duration', {
                advanced: true,
                min: 1,
                max: 10000,
                default: 400,
            }),
            field('easing', 'Choice', {
                advanced: true,
                default: 'Linear',
                choices: ['Linear', 'Smooth', 'Bounce'],
            }),
            field('blocked', 'Choice', {
                advanced: true,
                default: 'NearestFreeTile',
                choices: ['Stay', 'NearestFreeTile'],
            }),
        ]),
        node('effect.move_furni', 'Effect', 'Furniture', [
            field('furni', 'Subject', {
                required: true,
                bindingKinds: ['EntitySet'],
                subjectForms: ['Binding', 'Furni'],
            }),
            field('to', 'Subject', {
                required: true,
                bindingKinds: ['Entity', 'EntitySet', 'Position', 'PositionSet'],
                subjectForms: ['Binding', 'Furni', 'Tiles'],
            }),
            field('pick', 'Choice', {
                advanced: true,
                default: 'First',
                choices: ['First', 'Random'],
            }),
            ...travel(),
            field('policy', 'Choice', {
                advanced: true,
                default: 'AllOrNothing',
                choices: ['AllOrNothing', 'BestEffort'],
            }),
        ]),
        node('effect.push_furni', 'Effect', 'Furniture', [
            field('furni', 'Subject', {
                required: true,
                bindingKinds: ['EntitySet'],
                subjectForms: ['Binding', 'Furni'],
            }),
            field('direction', 'Choice', {
                required: true,
                default: 'AwayFromPlayer',
                choices: HEADINGS,
            }),
            field('steps', 'Int', { min: 1, max: 8, default: 1 }),
            field('rotate', 'Choice', {
                default: 'None',
                choices: ['None', 'Clockwise', 'CounterClockwise'],
            }),
            ...travel(),
            field('blocked', 'Choice', {
                advanced: true,
                default: 'Stay',
                choices: ['Stay', 'TurnClockwise'],
            }),
        ]),
        node('effect.match_snapshot', 'Effect', 'Furniture', [
            field('furni', 'FurniPicks', { required: true }),
            field('position', 'Bool', { default: true }),
            field('rotation', 'Bool', { default: true }),
            field('state', 'Bool', { default: true }),
            ...travel(),
        ]),
        node('effect.set_state', 'Effect', 'Furniture', [
            field('target', 'Subject', {
                required: true,
                default: { binding: '$trigger_furni' },
                bindingKinds: ['Entity', 'EntitySet'],
                subjectForms: ['Binding', 'Furni', 'Definition'],
            }),
            field('state', 'Int', { min: 0 }),
        ]),
        node('effect.say', 'Effect', 'Communication', [
            field('speaker', 'Subject', {
                required: true,
                default: { binding: '$actor' },
                bindingKinds: ['Entity'],
                subjectForms: ['Binding'],
            }),
            field('text', 'Text', { required: true, max: 100 }),
        ]),
        node('effect.emit_signal', 'Effect', 'Signal', [
            field('name', 'Text', { required: true }),
        ]),
        node(
            'effect.claim_variable',
            'Effect',
            'Variable',
            [field('variable', 'Variable', { required: true })],
            {
                ports: ['done', 'failed'],
            },
        ),
        node('effect.set_variable', 'Effect', 'Variable', [
            field('variable', 'Variable', { required: true }),
            field('subject', 'Subject', {
                bindingKinds: ['Entity'],
                subjectForms: ['Binding', 'Furni'],
            }),
            field('value', 'Decimal'),
            field('entity', 'Subject', {
                bindingKinds: ['Entity', 'EntitySet'],
                subjectForms: ['Binding', 'Furni', 'Definition'],
            }),
        ]),
        node('selector.furni_by_variable', 'Selector', 'Variable', [
            field('as', 'Binding', {
                required: true,
                produces: true,
                bindingKinds: ['EntitySet'],
            }),
            field('variable', 'Variable', { required: true }),
            field('comparison', 'Choice', {
                required: true,
                default: 'Equal',
                choices: ['Equal', 'NotEqual'],
            }),
            field('value', 'Decimal'),
            field('text', 'Text'),
            field('among', 'Subject', {
                bindingKinds: ['Entity', 'EntitySet'],
                subjectForms: ['Binding', 'Furni', 'Definition'],
            }),
        ]),
        node(
            'control.delay',
            'Control',
            'Flow',
            [field('ms', 'Duration', { required: true, min: 1 })],
            {
                ports: ['done'],
            },
        ),
    ],
});

export const vocabulary = (): WiredVocabulary => {
    const parsed = parseVocabulary(VOCABULARY_JSON);

    if (!parsed) throw new Error('the fixture vocabulary does not parse');

    return parsed;
};
