import { describe, expect, it } from 'vitest';

import type { WiredNode } from '../wiredDocument';
import { choiceWord, delayOf, seconds, signalOf, summaryOf } from '../wiredSummary';
import {
    categoriesOf,
    defaultConfig,
    isDefaultValue,
    kindFromTypeId,
    needsConfiguring,
    parseVocabulary,
} from '../wiredVocabulary';
import { vocabulary, VOCABULARY_JSON } from './vocabularyFixture';

describe('parseVocabulary', () => {
    it('reads version 5 with the common fields appended to every node of the kind', () => {
        const vocab = vocabulary();
        const say = vocab.nodes.find(node => node.type === 'effect.say');
        const compare = vocab.nodes.find(
            node => node.type === 'condition.variable_compare',
        );

        expect(vocab.nodes).toHaveLength(19);
        expect(say?.fields.map(field => field.name)).toEqual([
            'speaker',
            'text',
            'delayMs',
        ]);
        expect(say?.fields.at(-1)?.common).toBe(true);
        expect(compare?.fields.at(-1)?.name).toBe('negate');
        expect(
            vocab.nodes.find(node => node.type === 'condition.any')?.fields[0]
                .nodeKinds,
        ).toEqual(['Condition']);
    });

    it('reads the subject forms, the advanced marks, the categories and the binding sentences (D-E37, D-E39, D-E42)', () => {
        const vocab = vocabulary();
        const teleport = vocab.nodes.find(
            node => node.type === 'effect.teleport_player',
        );
        const stepOn = vocab.nodes.find(node => node.type === 'trigger.player_step_on');

        expect(teleport?.category).toBe('Player');
        expect(teleport?.fields[0].kind).toBe('Subject');
        expect(teleport?.fields[0].subjectForms).toEqual(['binding', 'furni', 'tiles']);
        expect(teleport?.fields[0].advanced).toBe(false);
        expect(
            teleport?.fields.filter(field => field.advanced).map(field => field.name),
        ).toEqual(['who', 'pick', 'style', 'durationMs', 'easing', 'blocked']);
        expect(stepOn?.category).toBe('Furniture');
        expect(stepOn?.produces[0]).toEqual({
            name: '$actor',
            kind: 'Entity',
            label: 'the player who stepped on it',
        });
    });

    it('folds a server still naming one tile into tiles, drops a form nothing picks, and keeps a category it has not heard of', () => {
        const raw = JSON.parse(VOCABULARY_JSON) as {
            nodes: {
                type: string;
                category: string;
                fields: { name: string; subjectForms?: string[] }[];
            }[];
        };
        const teleport = raw.nodes.find(node => node.type === 'effect.teleport_player');

        if (!teleport) throw new Error('fixture');

        teleport.category = 'Projectile';
        teleport.fields[0].subjectForms = ['Binding', 'Tile', 'Tiles', 'Players'];

        const parsed = parseVocabulary(JSON.stringify(raw))?.nodes.find(
            node => node.type === 'effect.teleport_player',
        );

        expect(parsed?.fields[0].subjectForms).toEqual(['binding', 'tiles']);
        expect(parsed?.category).toBe('Projectile');
        expect(
            categoriesOf(parseVocabulary(JSON.stringify(raw))?.nodes ?? []).at(-1),
        ).toBe('Projectile');
    });

    it('refuses every version but 5, and anything that is not a document', () => {
        const older = JSON.parse(VOCABULARY_JSON) as { version: number };

        for (const version of [2, 3, 4, 6]) {
            older.version = version;

            expect(parseVocabulary(JSON.stringify(older))).toBeUndefined();
        }

        expect(parseVocabulary('not json')).toBeUndefined();
        expect(parseVocabulary('')).toBeUndefined();
    });

    it('starts a config at the published defaults and knows which types need a hand first', () => {
        const vocab = vocabulary();
        const teleport = vocab.nodes.find(
            node => node.type === 'effect.teleport_player',
        );
        const stepOn = vocab.nodes.find(node => node.type === 'trigger.player_step_on');
        const say = vocab.nodes.find(node => node.type === 'effect.say');

        expect(teleport && defaultConfig(teleport)).toEqual({
            who: { binding: '$actor' },
            pick: 'First',
            style: 'Instant',
            durationMs: 400,
            easing: 'Linear',
            blocked: 'NearestFreeTile',
            delayMs: 0,
        });
        expect(teleport && needsConfiguring(teleport)).toBe(true);
        expect(stepOn && needsConfiguring(stepOn)).toBe(false);
        expect(say && needsConfiguring(say)).toBe(true);

        const style = teleport?.fields.find(field => field.name === 'style');

        expect(style && isDefaultValue(style, 'Instant')).toBe(true);
        expect(style && isDefaultValue(style, undefined)).toBe(true);
        expect(style && isDefaultValue(style, 'Slide')).toBe(false);
    });

    it('lists the categories of a family in the chooser order', () => {
        const effects = vocabulary().nodes.filter(node => node.kind === 'Effect');

        expect(categoriesOf(effects)).toEqual([
            'Player',
            'Furniture',
            'Signal',
            'Variable',
            'Communication',
        ]);
    });

    it('names a kind from a type id it has never seen', () => {
        expect(kindFromTypeId('selector.new_thing')).toBe('Selector');
        expect(kindFromTypeId('whatever')).toBeUndefined();
    });
});

describe('summaryOf', () => {
    const vocab = vocabulary();
    const typeOf = (type: string) => vocab.nodes.find(node => node.type === type);
    const node = (type: string, config: Record<string, unknown>): WiredNode => ({
        key: 'k',
        type,
        override: false,
        config,
    });
    const labelOf = (name: string) => (name === '$actor' ? 'the player' : name);

    it("says the config in the schema's order, common fields left to the chips, advanced ones only when changed", () => {
        expect(
            summaryOf(
                node('condition.variable_compare', {
                    variable: 'lvl',
                    subject: '$actor',
                    comparison: 'GreaterThanOrEqual',
                    value: 10,
                    negate: true,
                }),
                typeOf('condition.variable_compare'),
            ),
        ).toBe('lvl $actor ≥ 10');
        expect(
            summaryOf(
                node('selector.furni_picks', { as: '$exits', items: [{}, {}] }),
                typeOf('selector.furni_picks'),
            ),
        ).toBe('→ $exits 2 pieces');
        expect(
            summaryOf(
                node('effect.say', { speaker: '$actor', text: 'hi', delayMs: 1500 }),
                typeOf('effect.say'),
                labelOf,
            ),
        ).toBe('the player “hi”');
        expect(
            summaryOf(
                node('effect.teleport_player', {
                    to: { tiles: [{ x: 3, y: 4 }] },
                    who: { binding: '$actor' },
                    style: 'Instant',
                }),
                typeOf('effect.teleport_player'),
            ),
        ).toBe('3, 4');
        expect(
            summaryOf(
                node('effect.teleport_player', {
                    to: {
                        tiles: [
                            { x: 3, y: 4 },
                            { x: 5, y: 5 },
                        ],
                    },
                    style: 'Slide',
                    durationMs: 6000,
                }),
                typeOf('effect.teleport_player'),
            ),
        ).toBe('2 tiles slide 6 s');
        expect(
            summaryOf(
                node('effect.move_furni', {
                    furni: { furni: [{}, {}, {}] },
                    to: { definition: 4 },
                }),
                typeOf('effect.move_furni'),
            ),
        ).toBe('3 pieces every piece of one kind');
        expect(
            summaryOf(
                node('trigger.player_step_on', {}),
                typeOf('trigger.player_step_on'),
            ),
        ).toBe('does trigger.player_step_on');
        expect(summaryOf(node('effect.gone', {}), undefined)).toBe('effect.gone');
    });

    it('reads the chips off the config', () => {
        expect(delayOf(node('effect.say', { delayMs: 1500 }))).toBe(1500);
        expect(seconds(1500)).toBe('1.5 s');
        expect(seconds(2000)).toBe('2 s');
        expect(
            signalOf(
                node('effect.emit_signal', { name: 'lap' }),
                typeOf('effect.emit_signal'),
            ),
        ).toBe('lap');
        expect(
            signalOf(node('effect.say', { text: 'lap' }), typeOf('effect.say')),
        ).toBeUndefined();
        expect(choiceWord('bestEffort')).toBe('best effort');
    });
});
