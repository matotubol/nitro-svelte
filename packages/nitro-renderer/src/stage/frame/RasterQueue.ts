import { NitroLogger } from '@nitrodevco/nitro-api';

export type RasterJob = () => void;

// Budgeted job queue for render-to-texture work; load storms smear across frames (M1+).
export class RasterQueue {
    private _jobs: RasterJob[] = [];
    private _lastFlushed = 0;

    public get size(): number {
        return this._jobs.length;
    }

    // jobs run by the most recent flush; the render gate treats raster work as a change
    public get lastFlushed(): number {
        return this._lastFlushed;
    }

    public enqueue(job: RasterJob): void {
        this._jobs.push(job);
    }

    public flush(budget: number): void {
        let ran = 0;

        while (this._jobs.length && (ran < budget)) {
            const job = this._jobs.shift();

            if (!job) continue;

            try {
                job();
            } catch (err) {
                NitroLogger.error(err);
            }

            ran++;
        }

        this._lastFlushed = ran;
    }
}
