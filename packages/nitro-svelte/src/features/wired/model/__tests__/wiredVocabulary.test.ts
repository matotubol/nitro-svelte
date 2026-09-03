import { describe, expect, it } from 'vitest';

import type { WiredNode } from '../wiredDocument';
import { choiceWord, delayOf, seconds, signalOf, summaryOf } from '../wiredSummary';
import { defaultConfig, kindFromTypeId, needsConfiguring, parseVocabulary } from '../wiredVocabulary';
import { vocabulary, VOCABULARY_JSON } from './vocabularyFixture';

describe('parseVocabulary', () => {
    it('reads version 4 with the common fields appended to every node of the kind', () => {
        const vocab = vocabulary();
        const say = vocab.nodes.find(node => node.type === 'effect.say');
        const compare = vocab.nodes.find(node => node.type === 'condition.variable_compare');

        expect(vocab.nodes).toHaveLength(14);
        expect(say?.fields.map(field => field.name)).toEqual(['speaker', 'text', 'delayMs']);
        expect(say?.fields.at(-1)?.common).toBe(true);
        expect(compare?.fields.at(-1)?.name).toBe('negate');
        expect(vocab.nodes.find(node => node.type === 'condition.any')?.fields[0].nodeKinds).toEqual(['Condition']);
    });

    it('reads the subject forms and the binding sentences a version-4 server publishes', () => {
        const vocab = vocabulary();
        const relocate = vocab.nodes.find(node => node.type === 'effect.relocate');
        const stepOn = vocab.nodes.find(node => node.type === 'trigger.player_step_on');

        expect(relocate?.fields[0].kind).toBe('Subject');
        expect(relocate?.fields[0].subjectForms).toEqual(['binding', 'furni', 'players']);
        expect(relocate?.fields[1].subjectForms).toEqual(['binding', 'furni', 'tile', 'tiles']);
        expect(stepOn?.produces[0]).toEqual({ name: '$actor', kind: 'Entity', label: 'the player who stepped on it' });
    });

    it('still reads versions 2 and 3, without the sentences, and refuses anything else', () => {
        const older = JSON.parse(VOCABULARY_JSON) as { version: number };

        older.version = 3;

        expect(parseVocabulary(JSON.stringify(older))?.nodes).toHaveLength(14);

        older.version = 2;

        expect(parseVocabulary(JSON.stringify(older))?.nodes).toHaveLength(14);

        older.version = 9;

        expect(parseVocabulary(JSON.stringify(older))).toBeUndefined();
        expect(parseVocabulary('not json')).toBeUndefined();
        expect(parseVocabulary('')).toBeUndefined();
    });

    it('starts a config at the published defaults and knows which types need a hand first', () => {
        const vocab = vocabulary();
        const relocate = vocab.nodes.find(node => node.type === 'effect.relocate');
        const stepOn = vocab.nodes.find(node => node.type === 'trigger.player_step_on');
        const say = vocab.nodes.find(node => node.type === 'effect.say');

        expect(relocate && defaultConfig(relocate)).toEqual({ targets: { binding: '$actor' }, pick: 'first', delayMs: 0 });
        expect(relocate && needsConfiguring(relocate)).toBe(true);
        expect(stepOn && needsConfiguring(stepOn)).toBe(false);
        expect(say && needsConfiguring(say)).toBe(true);
    });

    it('names a kind from a type id it has never seen', () => {
        expect(kindFromTypeId('selector.new_thing')).toBe('Selector');
        expect(kindFromTypeId('whatever')).toBeUndefined();
    });
});

describe('summaryOf', () => {
    const vocab = vocabulary();
    const typeOf = (type: string) => vocab.nodes.find(node => node.type === type);
    const node = (type: string, config: Record<string, unknown>): WiredNode => ({ key: 'k', type, override: false, config });
    const labelOf = (name: string) => (name === '$actor' ? 'the player' : name);

    it("says the config in the schema's order, common fields left to the chips", () => {
        expect(summaryOf(node('condition.variable_compare', { variable: 'lvl', subject: '$actor', comparison: 'GreaterThanOrEqual', value: 10, negate: true }), typeOf('condition.variable_compare'))).toBe('lvl $actor ≥ 10');
        expect(summaryOf(node('selector.furni_picks', { as: '$exits', items: [{}, {}] }), typeOf('selector.furni_picks'))).toBe('→ $exits 2 pieces');
        expect(summaryOf(node('effect.say', { speaker: '$actor', text: 'hi', delayMs: 1500 }), typeOf('effect.say'), labelOf)).toBe('the player “hi”');
        expect(summaryOf(node('effect.relocate', { targets: { furni: [{}, {}, {}] }, to: { tile: { x: 3, y: 4 } } }), typeOf('effect.relocate'))).toBe('3 pieces 3, 4');
        expect(summaryOf(node('trigger.player_step_on', {}), typeOf('trigger.player_step_on'))).toBe('does trigger.player_step_on');
        expect(summaryOf(node('effect.gone', {}), undefined)).toBe('effect.gone');
    });

    it('reads the chips off the config', () => {
        expect(delayOf(node('effect.say', { delayMs: 1500 }))).toBe(1500);
        expect(seconds(1500)).toBe('1.5 s');
        expect(seconds(2000)).toBe('2 s');
        expect(signalOf(node('effect.emit_signal', { name: 'lap' }), typeOf('effect.emit_signal'))).toBe('lap');
        expect(signalOf(node('effect.say', { text: 'lap' }), typeOf('effect.say'))).toBeUndefined();
        expect(choiceWord('bestEffort')).toBe('best effort');
    });
});
