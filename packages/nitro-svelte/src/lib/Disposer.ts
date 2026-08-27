import { NitroLogger } from '@nitrodevco/nitro-api';

/*
 * Tracked releases, the sibling of TimerBag for everything that is not a timer. The rule
 * it enforces: a subscription that is neither on a bus that dies with its owner nor
 * inside an `$effect` lives here, or it leaks.
 */
export class Disposer {
    private readonly releases = new Set<() => void>();

    /** Returns a release that also un-tracks, for the rare early one. */
    add(release: () => void): () => void {
        this.releases.add(release);

        return () => {
            if (!this.releases.delete(release)) return;

            release();
        };
    }

    get size(): number {
        return this.releases.size;
    }

    disposeAll(): void {
        // drained first: a release that registers another must not reopen the walk
        const releases = [...this.releases];

        this.releases.clear();

        for (const release of releases) {
            try {
                release();
            } catch (err) {
                NitroLogger.error('Disposer: release failed', err);
            }
        }
    }
}
