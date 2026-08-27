import type { IActiveActionData } from '@nitrodevco/nitro-api';

import type { AvatarImageActionCache } from './AvatarImageActionCache';

// Action caches for one body part plus its current action/direction state.
export class AvatarImageBodyPartCache {
    private _cache: Map<string, AvatarImageActionCache> = new Map();
    private _currentAction: IActiveActionData | undefined = undefined;
    private _currentDirection: number = 0;
    private _disposed: boolean = false;

    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;

        for (const cache of this._cache.values()) cache.dispose();

        this._cache.clear();
    }

    // drops actions idle for at least `time` ms as of `max`; (0, now) clears everything
    public disposeActions(time: number, max: number): void {
        if (this._disposed) return;

        for (const [key, cache] of this._cache.entries()) {
            if ((max - cache.lastAccessTime) >= time) {
                cache.dispose();

                this._cache.delete(key);
            }
        }
    }

    public getActionCache(action: IActiveActionData | undefined = undefined): AvatarImageActionCache | undefined {
        if (!this._currentAction) return undefined;

        action ??= this._currentAction;

        return this._cache.get(action.overridingAction || action.id);
    }

    public updateActionCache(action: IActiveActionData, cache: AvatarImageActionCache): void {
        this._cache.set(action.overridingAction || action.id, cache);
    }

    public setAction(action: IActiveActionData, time: number): void {
        if (!this._currentAction) this._currentAction = action;

        const cache = this.getActionCache(this._currentAction);

        if (cache) cache.lastAccessTime = time;

        this._currentAction = action;
    }

    public get action(): IActiveActionData | undefined {
        return this._currentAction;
    }

    public get direction(): number {
        return this._currentDirection;
    }

    public set direction(direction: number) {
        this._currentDirection = direction;
    }
}
