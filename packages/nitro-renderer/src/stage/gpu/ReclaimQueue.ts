// Double-buffered destroy queue: flush() only runs callbacks queued at or before the
// PREVIOUS flush, so nothing dies in the frame it was queued (WebGPU submit safety).
export class ReclaimQueue {
    private _pending: (() => void)[] = [];
    private _ready: (() => void)[] = [];

    public add(fn: () => void): void {
        this._pending.push(fn);
    }

    public flush(): void {
        if (this._ready.length) {
            for (const fn of this._ready) {
                try {
                    fn();
                } catch {
                    // target already destroyed elsewhere; nothing left to free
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
