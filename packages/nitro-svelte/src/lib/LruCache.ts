/*
 * Small bounded LRU built on Map insertion order. Every module-level cache in
 * this package must be bounded — an unbounded cache of data URLs or textures
 * is a slow memory leak. `onEvict` lets callers release backing resources
 * (revoke object URLs, destroy textures) when an entry falls out. It runs once
 * per entry that leaves — pushed out by size, deleted, replaced or cleared —
 * and always after that entry is out of the map, never for one still in it.
 */
export class LruCache<K, V> {
    private readonly map = new Map<K, V>();

    constructor(
        private readonly maxSize: number,
        private readonly onEvict?: (key: K, value: V) => void,
    ) {
        if (maxSize < 1) throw new Error('LruCache maxSize must be >= 1');
    }

    get(key: K): V | undefined {
        const value = this.map.get(key);

        if (value === undefined && !this.map.has(key)) return undefined;

        // refresh recency
        this.map.delete(key);
        this.map.set(key, value as V);

        return value;
    }

    has(key: K): boolean {
        return this.map.has(key);
    }

    set(key: K, value: V): void {
        const hadKey = this.map.has(key);
        const replaced = hadKey ? (this.map.get(key) as V) : undefined;

        if (hadKey) this.map.delete(key);

        this.map.set(key, value);

        // a replaced value has fallen out like any other; re-setting the SAME object is a
        // recency refresh, and releasing it there would destroy the entry just stored
        if (hadKey && replaced !== value) this.onEvict?.(key, replaced as V);

        if (this.map.size > this.maxSize) {
            const oldest = this.map.keys().next().value as K;
            const evicted = this.map.get(oldest) as V;

            this.map.delete(oldest);
            this.onEvict?.(oldest, evicted);
        }
    }

    delete(key: K): boolean {
        if (!this.map.has(key)) return false;

        const value = this.map.get(key) as V;

        this.map.delete(key);
        this.onEvict?.(key, value);

        return true;
    }

    clear(): void {
        // drained first, like Disposer: an entry is out of the cache before its release
        // runs, so an onEvict that reads this cache cannot be handed the same entry twice
        const entries = this.onEvict ? [...this.map] : [];

        this.map.clear();

        for (const [key, value] of entries) this.onEvict?.(key, value);
    }

    get size(): number {
        return this.map.size;
    }
}
