import type { AvatarRasterHost, AvatarTextureHandle } from '../host/AvatarRasterHost';

type Entry = {
    handle: AvatarTextureHandle;
    host: AvatarRasterHost;
};

// Cross-avatar L2 for composed full-image frames, keyed (figure|scale|direction+actions+
// frame): compose-once, read-many. Entries are immutable; eviction drops only the cache's
// own reference, so in-use textures live on via their users' refs and die deferred.
export class SharedFullImageCache {
    // entries are <= ~192x120x4 (~90KB GPU); 64 caps the pool near 6MB
    private static BUDGET: number = 64;

    private _entries: Map<string, Entry> = new Map();

    public get size(): number {
        return this._entries.size;
    }

    // returns without transferring ownership; callers retain() whatever they keep
    public get(key: string, host: AvatarRasterHost): AvatarTextureHandle | undefined {
        const entry = this._entries.get(key);

        if (!entry) return undefined;

        // device loss killed the lease, or the raster host was swapped: prune
        if (!entry.handle.alive || entry.host !== host) {
            this._entries.delete(key);
            entry.handle.release();

            return undefined;
        }

        this._entries.delete(key);
        this._entries.set(key, entry);

        return entry.handle;
    }

    // takes ownership of one reference on `handle`; first publisher wins a same-key race
    public put(key: string, handle: AvatarTextureHandle, host: AvatarRasterHost): void {
        const existing = this._entries.get(key);

        if (existing) {
            if (existing.handle.alive && existing.host === host) {
                handle.release();

                return;
            }

            this._entries.delete(key);
            existing.handle.release();
        }

        this._entries.set(key, { handle, host });

        while (this._entries.size > SharedFullImageCache.BUDGET) {
            const oldestKey = this._entries.keys().next().value;

            if (oldestKey === undefined) break;

            this._entries.get(oldestKey)?.handle.release();
            this._entries.delete(oldestKey);
        }
    }

    public clear(): void {
        for (const entry of this._entries.values()) entry.handle.release();

        this._entries.clear();
    }
}
