import { describe, expect, it, vi } from 'vitest';

import { LruCache } from '#base/lib/LruCache';

const withEvictions = <K, V>(maxSize: number) => {
    const evicted: [K, V][] = [];
    const cache = new LruCache<K, V>(maxSize, (key, value) =>
        evicted.push([key, value]),
    );

    return { cache, evicted };
};

describe('LruCache', () => {
    it('rejects a maxSize that cannot hold an entry', () => {
        expect(() => new LruCache<string, number>(0)).toThrow(
            'LruCache maxSize must be >= 1',
        );
        expect(() => new LruCache<string, number>(-1)).toThrow(
            'LruCache maxSize must be >= 1',
        );
    });

    it('hands the evicted key and value to onEvict when it overflows', () => {
        const { cache, evicted } = withEvictions<string, number>(2);

        cache.set('a', 1);
        cache.set('b', 2);
        cache.set('c', 3);

        expect(evicted).toEqual([['a', 1]]);
        expect(cache.has('a')).toBe(false);
    });

    it('hands every entry to onEvict on clear()', () => {
        const { cache, evicted } = withEvictions<string, number>(4);

        cache.set('a', 1);
        cache.set('b', 2);
        cache.clear();

        expect(evicted).toEqual([
            ['a', 1],
            ['b', 2],
        ]);
        expect(cache.size).toBe(0);
    });

    it('hands the removed key and value to onEvict exactly once on delete()', () => {
        const onEvict = vi.fn();
        const cache = new LruCache<string, number>(4, onEvict);

        cache.set('a', 1);

        expect(cache.delete('a')).toBe(true);
        expect(onEvict).toHaveBeenCalledTimes(1);
        expect(onEvict).toHaveBeenCalledWith('a', 1);

        expect(cache.delete('a')).toBe(false);
        expect(onEvict).toHaveBeenCalledTimes(1);
    });

    it('releases the value a set() replaces, and never the one it just stored', () => {
        const { cache, evicted } = withEvictions<string, number>(4);

        cache.set('a', 1);
        cache.set('a', 2);

        expect(evicted).toEqual([['a', 1]]);
        expect(cache.get('a')).toBe(2);
        expect(cache.size).toBe(1);
    });

    it('treats re-setting the same value as a recency refresh, not a release', () => {
        const value = { texture: 'live' };
        const onEvict = vi.fn();
        const cache = new LruCache<string, { texture: string }>(4, onEvict);

        cache.set('a', value);
        cache.set('a', value);

        expect(onEvict).not.toHaveBeenCalled();
        expect(cache.get('a')).toBe(value);
    });

    it('releases each entry once when onEvict reads the cache during clear()', () => {
        const evicted: string[] = [];
        let probed = false;
        const cache = new LruCache<string, number>(4, key => {
            evicted.push(key);

            if (probed) return;

            probed = true;

            // a release that looks the cache up must not resurrect a walked entry —
            // get() refreshes recency, which would put it back at the end of the walk
            cache.get('a');
        });

        cache.set('a', 1);
        cache.set('b', 2);
        cache.set('c', 3);
        cache.clear();

        expect(evicted).toEqual(['a', 'b', 'c']);
        expect(cache.size).toBe(0);
    });

    it('reports false and releases nothing when deleting an absent key', () => {
        const onEvict = vi.fn();
        const cache = new LruCache<string, number>(4, onEvict);

        cache.set('a', 1);

        expect(cache.delete('b')).toBe(false);
        expect(onEvict).not.toHaveBeenCalled();
        expect(cache.size).toBe(1);
    });

    /*
     * The three below are the only tests that tell an LRU from a plain insertion-order
     * queue, so each one reads the OLDER key and then overflows: a FIFO drops that key,
     * an LRU drops the one that was not touched. An assertion that never reads a key
     * before overflowing would pass for either.
     */

    it('evicts the least recently used entry, not the oldest inserted', () => {
        const { cache, evicted } = withEvictions<string, number>(2);

        cache.set('a', 1);
        cache.set('b', 2);

        // insertion order is a, b — the read makes b the least recently used
        expect(cache.get('a')).toBe(1);

        cache.set('c', 3);

        expect(evicted).toEqual([['b', 2]]);
        expect(cache.get('a')).toBe(1);
        expect(cache.has('b')).toBe(false);
    });

    it('counts a set() over an existing key as a use', () => {
        const { cache, evicted } = withEvictions<string, number>(2);

        cache.set('a', 1);
        cache.set('b', 2);
        // the overwrite is a use of 'a', which leaves 'b' as the one to go
        cache.set('a', 9);
        cache.set('c', 3);

        expect(evicted).toEqual([
            ['a', 1],
            ['b', 2],
        ]);
        expect(cache.get('a')).toBe(9);
        expect(cache.has('b')).toBe(false);
    });

    it('counts a get() of a stored undefined as a use', () => {
        const { cache, evicted } = withEvictions<string, number | undefined>(2);

        cache.set('a', undefined);
        cache.set('b', 2);

        // a miss and a hit holding undefined both read back undefined; only the hit is a
        // use, so a value-only presence check would leave this entry stuck at the front
        expect(cache.get('a')).toBeUndefined();

        cache.set('c', 3);

        expect(evicted).toEqual([['b', 2]]);
        expect(cache.has('a')).toBe(true);
        expect(cache.has('b')).toBe(false);
    });

    it('stays within maxSize across a long run of writes', () => {
        const cache = new LruCache<number, number>(3);

        for (let i = 0; i < 50; i++) {
            cache.set(i, i * 2);

            expect(cache.size).toBeLessThanOrEqual(3);
        }

        expect(cache.size).toBe(3);
        expect(cache.get(49)).toBe(98);
        expect(cache.has(46)).toBe(false);
    });

    it('survives every removal path without an onEvict hook', () => {
        const cache = new LruCache<string, number>(1);

        expect(() => {
            cache.set('a', 1);
            cache.set('b', 2);
            cache.delete('b');
            cache.set('c', 3);
            cache.clear();
        }).not.toThrow();

        expect(cache.size).toBe(0);
    });

    it('treats a stored undefined as a present entry', () => {
        const { cache, evicted } = withEvictions<string, number | undefined>(2);

        cache.set('a', undefined);

        expect(cache.has('a')).toBe(true);
        expect(cache.get('a')).toBeUndefined();
        expect(cache.size).toBe(1);

        expect(cache.get('missing')).toBeUndefined();
        expect(cache.size).toBe(1);

        expect(cache.delete('a')).toBe(true);
        expect(evicted).toEqual([['a', undefined]]);
    });
});
