import { UPDATE_PRIORITY } from 'pixi.js';

import { GetTicker } from './GetTicker';

// Destroying GPU resources mid-frame causes WebGPU "used in submit while destroyed" errors,
// which drop the whole frame. Deferred callbacks run post-render (LOW priority) one frame later.
export class DeferredGpuDisposal {
    private static _pending: (() => void)[] = [];
    private static _ready: (() => void)[] = [];
    private static _started = false;

    public static defer(dispose: () => void): void {
        this.start();

        this._pending.push(dispose);
    }

    public static start(): void {
        if (this._started) return;

        this._started = true;

        // called through the class rather than passed unbound: the ticker entry is
        // never removed, so there is no handler identity to preserve
        GetTicker().add(
            () => DeferredGpuDisposal.drain(),
            undefined,
            UPDATE_PRIORITY.LOW,
        );
    }

    private static drain(): void {
        if (this._ready.length) {
            for (const dispose of this._ready) {
                try {
                    dispose();
                } catch {
                    // already destroyed elsewhere; nothing left to free
                }
            }

            this._ready.length = 0;
        }

        if (this._pending.length) {
            const swap = this._ready;

            this._ready = this._pending;
            this._pending = swap;
        }
    }
}
