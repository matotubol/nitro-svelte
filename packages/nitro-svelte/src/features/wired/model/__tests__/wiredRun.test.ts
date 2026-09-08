import { describe, expect, it } from 'vitest';

import type { WiredNode } from '../wiredDocument';
import type { WiredShapeItem } from '../wiredLayout';
import { typeInfoOf } from '../wiredLayout';
import { continuesRun } from '../wiredRun';
import { vocabulary } from './vocabularyFixture';

const info = typeInfoOf(vocabulary());

const node = (
    key: string,
    type: string,
    config: Record<string, unknown> = {},
): WiredNode => ({ key, type, override: false, config });
const item = (key: string, otherwise: WiredShapeItem[] = []): WiredShapeItem => ({
    key,
    members: [],
    otherwise,
});

describe('continuesRun', () => {
    const nodes = new Map<string, WiredNode>([
        ['say', node('say', 'effect.say')],
        ['say2', node('say2', 'effect.say')],
        ['late', node('late', 'effect.say', { delayMs: 500 })],
        ['chance', node('chance', 'condition.variable_compare')],
        ['wait', node('wait', 'control.delay')],
    ]);
    const nodeOf = (key: string) => nodes.get(key);
    const never = () => false;

    it('says and for an effect straight after an effect', () => {
        expect(continuesRun([item('say'), item('say2')], 1, nodeOf, info, never)).toBe(
            true,
        );
    });

    it('starts over at the top, after a check, after a pause, and with a delay of its own', () => {
        expect(continuesRun([item('say'), item('say2')], 0, nodeOf, info, never)).toBe(
            false,
        );
        expect(
            continuesRun([item('chance'), item('say')], 1, nodeOf, info, never),
        ).toBe(false);
        expect(continuesRun([item('wait'), item('say')], 1, nodeOf, info, never)).toBe(
            false,
        );
        expect(continuesRun([item('say'), item('late')], 1, nodeOf, info, never)).toBe(
            false,
        );
    });

    it('starts over under a box', () => {
        expect(
            continuesRun(
                [item('say', [item('say2')]), item('say2')],
                1,
                nodeOf,
                info,
                never,
            ),
        ).toBe(false);
        expect(
            continuesRun(
                [item('say'), item('say2')],
                1,
                nodeOf,
                info,
                key => key === 'say',
            ),
        ).toBe(false);
    });
});
