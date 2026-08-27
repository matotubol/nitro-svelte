import type { AvatarImageDirectionCache } from './AvatarImageDirectionCache';

// Direction caches for one action, stamped with a last-access time for idle eviction.
export class AvatarImageActionCache {
    private _cache: Map<number, AvatarImageDirectionCache> = new Map();
    private _lastAccessTime: number;

    constructor(now: number = 0) {
        this._lastAccessTime = now;
    }

    public dispose(): void {
        for (const direction of this._cache.values()) direction.dispose();

        this._cache.clear();
    }

    public getDirectionCache(direction: number): AvatarImageDirectionCache | undefined {
        return this._cache.get(direction);
    }

    public updateDirectionCache(direction: number, cache: AvatarImageDirectionCache): void {
        this._cache.set(direction, cache);
    }

    public get lastAccessTime(): number {
        return this._lastAccessTime;
    }

    public set lastAccessTime(time: number) {
        this._lastAccessTime = time;
    }
}
