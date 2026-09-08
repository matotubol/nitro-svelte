import { describe, expect, it } from 'vitest';

import { parseDocument } from '../wiredDocument';
import { readProgram, typeInfoOf } from '../wiredLayout';
import { problemsOf } from '../wiredValidation';
import { vocabulary } from './vocabularyFixture';

const programOf = (
    nodes: { key: string; type: string; config?: Record<string, unknown> }[],
    edges: { from: string; to: string }[],
) => {
    const document = parseDocument(JSON.stringify({ name: 'p', nodes, edges }));
    const reading = document
        ? readProgram(document, typeInfoOf(vocabulary()))
        : undefined;

    if (reading?.ok !== true) throw new Error('the fixture program does not read');

    return reading.program;
};

describe('problemsOf', () => {
    it('lets a variable remember a thing with no value written, since the schema no longer requires one', () => {
        const program = programOf(
            [
                { key: 'on', type: 'trigger.player_step_on' },
                {
                    key: 'keep',
                    type: 'effect.set_variable',
                    config: {
                        variable: 'chosen',
                        entity: { binding: '$trigger_furni' },
                    },
                },
            ],
            [{ from: 'on', to: 'keep' }],
        );

        expect(problemsOf(program, vocabulary())).toEqual([]);
    });

    it('still wants the variable a furniture-by-variable selection reads', () => {
        const program = programOf(
            [
                { key: 'on', type: 'trigger.player_step_on' },
                {
                    key: 'pawns',
                    type: 'selector.furni_by_variable',
                    config: { as: '$pawns', comparison: 'Equal', text: 'white' },
                },
            ],
            [{ from: 'on', to: 'pawns' }],
        );

        expect(problemsOf(program, vocabulary())).toEqual([
            { nodeKey: 'pawns', message: 'variable: needed' },
        ]);
    });
});
