import { describe, expect, it } from 'vitest';

import { ReclaimQueue } from '../gpu/ReclaimQueue';

describe('ReclaimQueue', () => {
    it('never runs a callback at the flush of the frame it was queued in', () => {
        const queue = new ReclaimQueue();
        const calls: string[] = [];

        queue.add(() => calls.push('a'));

        queue.flush();

        expect(calls).toEqual([]);

        queue.flush();

        expect(calls).toEqual(['a']);

        queue.flush();

        expect(calls).toEqual(['a']);
    });

    it('delays callbacks queued between flushes by one extra flush', () => {
        const queue = new ReclaimQueue();
        const calls: string[] = [];

        queue.flush();

        queue.add(() => calls.push('b'));

        queue.flush();

        expect(calls).toEqual([]);

        queue.flush();

        expect(calls).toEqual(['b']);
    });

    it('a throwing callback does not block the rest of the batch', () => {
        const queue = new ReclaimQueue();
        const calls: string[] = [];

        queue.add(() => {
            throw new Error('already destroyed');
        });
        queue.add(() => calls.push('survivor'));

        queue.flush();
        queue.flush();

        expect(calls).toEqual(['survivor']);
    });

    it('callbacks queued during a flush wait a full cycle', () => {
        const queue = new ReclaimQueue();
        const calls: string[] = [];

        queue.add(() => {
            calls.push('outer');

            queue.add(() => calls.push('inner'));
        });

        queue.flush();
        queue.flush();

        expect(calls).toEqual(['outer']);

        queue.flush();

        expect(calls).toEqual(['outer', 'inner']);
    });
});
