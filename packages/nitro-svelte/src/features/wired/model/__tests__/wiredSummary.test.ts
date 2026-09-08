import { describe, expect, it } from 'vitest';

import type { WiredNode } from '../wiredDocument';
import { summaryOf } from '../wiredSummary';
import { vocabulary } from './vocabularyFixture';

const typeOf = (type: string) => vocabulary().nodes.find(node => node.type === type);

const node = (type: string, config: Record<string, unknown>): WiredNode => ({
    key: 'k',
    type,
    override: false,
    config,
});

describe('summaryOf', () => {
    it('says a furniture-by-variable selection as its name, the variable and the text it wants', () => {
        const line = summaryOf(
            node('selector.furni_by_variable', {
                as: '$pawns',
                variable: 'role',
                comparison: 'Equal',
                text: 'white',
            }),
            typeOf('selector.furni_by_variable'),
        );

        expect(line).toBe('→ $pawns role = “white”');
    });

    it('says a variable that remembers a thing by the thing, with no value to show', () => {
        const line = summaryOf(
            node('effect.set_variable', {
                variable: 'chosen',
                entity: { binding: '$trigger_furni' },
            }),
            typeOf('effect.set_variable'),
            name => (name === '$trigger_furni' ? 'the furniture stepped on' : name),
        );

        expect(line).toBe('chosen the furniture stepped on');
    });
});
