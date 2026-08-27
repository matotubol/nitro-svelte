/*
 * Tracked timers. Every setTimeout/setInterval in a store or long-lived object
 * goes through a TimerBag owned by that object; `disposeAll()` runs in its
 * dispose path (or a component $effect teardown). This closes a classic leak
 * class: bare timer callbacks firing against state that was replaced or
 * disposed in the meantime, or piling up across room switches.
 */
export class TimerBag {
    private readonly timeouts = new Set<ReturnType<typeof setTimeout>>();
    private readonly intervals = new Set<ReturnType<typeof setInterval>>();

    timeout(fn: () => void, ms: number): ReturnType<typeof setTimeout> {
        const id = setTimeout(() => {
            this.timeouts.delete(id);
            fn();
        }, ms);

        this.timeouts.add(id);

        return id;
    }

    interval(fn: () => void, ms: number): ReturnType<typeof setInterval> {
        const id = setInterval(fn, ms);

        this.intervals.add(id);

        return id;
    }

    clearTimeout(id: ReturnType<typeof setTimeout>): void {
        clearTimeout(id);
        this.timeouts.delete(id);
    }

    clearInterval(id: ReturnType<typeof setInterval>): void {
        clearInterval(id);
        this.intervals.delete(id);
    }

    disposeAll(): void {
        for (const id of this.timeouts) clearTimeout(id);
        for (const id of this.intervals) clearInterval(id);

        this.timeouts.clear();
        this.intervals.clear();
    }
}
