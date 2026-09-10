import { NitroLogger } from '../utils';
import type { IEventDispatcher } from './IEventDispatcher';
import type { INitroEvent } from './INitroEvent';

export class EventDispatcher implements IEventDispatcher {
    private _listeners: Map<string, ((event: INitroEvent) => void)[]> = new Map();

    public dispose(): void {
        this.removeAllListeners();
    }

    public addEventListener<T extends INitroEvent>(
        type: string,
        cb: (event: T) => void,
    ): (() => void) | undefined {
        if (!type || !type.length || !cb) return undefined;

        // one erased list per type: the type key is what proves an event is a T,
        // so the widening happens here, once, and never again on this path
        const listener = cb as (event: INitroEvent) => void;

        let listeners = this._listeners.get(type);

        if (!listeners) {
            listeners = [];

            this._listeners.set(type, listeners);
        }

        // a duplicate registration would double-fire and leave one orphan copy behind
        // after the single disposer runs; the same pair registers exactly once
        if (listeners.indexOf(listener) < 0) listeners.push(listener);

        NitroLogger.events('Added Event Listener', type);

        return () => {
            this.removeEventListener(type, listener);
        };
    }

    public removeEventListener(type: string, cb: (event: INitroEvent) => void): void {
        if (!type || !cb) return;

        const existing = this._listeners.get(type);

        if (!existing || !existing.length) return;

        for (const [i, existingCb] of existing.entries()) {
            if (existingCb !== cb) continue;

            existing.splice(i, 1);

            if (!existing.length) this._listeners.delete(type);

            return;
        }
    }

    public dispatchEvent(event: INitroEvent): boolean {
        if (!event) return false;

        NitroLogger.events('Dispatched Event', event.type);

        this.processEvent(event);

        return true;
    }

    private processEvent(event: INitroEvent): void {
        const listeners = this._listeners.get(event.type);

        if (!listeners || !listeners.length) return;

        const callbacks: ((event: INitroEvent) => void)[] = [];

        for (const cb of listeners) callbacks.push(cb);

        while (callbacks.length) {
            try {
                callbacks.shift()?.(event);
            } catch (err) {
                NitroLogger.error(err instanceof Error ? err.stack : err);

                return;
            }
        }
    }

    public removeAllListeners(): void {
        this._listeners.clear();
    }
}
