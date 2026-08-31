import type { GpuStats } from '@nitrodevco/nitro-renderer';
import { describe, expect, it } from 'vitest';

import {
    batchesPerFrame,
    GPU_STATS_CSV_HEADER,
    gpuStatsCsv,
    NO_ATLAS_CLASS,
    worstAtlasClass,
} from '../gpuStatsCsv';

type ClassRow = { key: string; free: number; used: number; size: number };

const sampleWith = (classes: ClassRow[]): GpuStats => ({
    leases: 0,
    arenaBytes: 0,
    errorCount: 0,
    submits: 0,
    composes: 0,
    batchDraws: 0,
    frames: 0,
    batchBindGroups: { size: 0, evictions: 0, collisions: 0, graveyard: 0 },
    gpuBindGroupHash: { size: 0, pruned: 0 },
    managedSources: 0,
    sourceTombstones: 0,
    atlas: {
        pages: 0,
        slotsLive: 0,
        slotsFree: 0,
        spillsAtCap: 0,
        spillsNoDevice: 0,
        pagesReclaimed: 0,
        bytes: 0,
        classes,
    },
});

// the 90x130 class full while 64x50 sits nearly empty — the state the global
// slotsFree reports as healthy and the per-class number reports as starving
const STARVING = [
    { key: '90x130', free: 0, used: 315, size: 315 },
    { key: '64x50', free: 1109, used: 1, size: 1110 },
];

describe('worstAtlasClass', () => {
    it('selects the most-occupied class rather than the empty sentinel', () => {
        // the shipped defect: a zero-size seed makes the cross-multiplied
        // comparison 0 <= 0 for every entry, so the readout is a constant
        expect(worstAtlasClass(sampleWith(STARVING))).toEqual({
            key: '90x130',
            free: 0,
            used: 315,
            size: 315,
        });
    });

    it('does not depend on class order', () => {
        expect(worstAtlasClass(sampleWith([...STARVING].reverse())).key).toBe('90x130');
    });

    it('compares by ratio, not by absolute used', () => {
        // 64x50 holds far more cells; 90x130 is the fuller class
        const worst = worstAtlasClass(
            sampleWith([
                { key: '64x50', free: 610, used: 500, size: 1110 },
                { key: '90x130', free: 15, used: 300, size: 315 },
            ]),
        );

        expect(worst.key).toBe('90x130');
    });

    it('reports the sentinel only when no class has cells', () => {
        expect(worstAtlasClass(sampleWith([]))).toBe(NO_ATLAS_CLASS);
        expect(
            worstAtlasClass(sampleWith([{ key: 'x', free: 0, used: 0, size: 0 }])),
        ).toBe(NO_ATLAS_CLASS);
    });

    it('reports a real key for a sized-but-empty class', () => {
        const worst = worstAtlasClass(
            sampleWith([{ key: '90x130', free: 315, used: 0, size: 315 }]),
        );

        expect(worst.key).toBe('90x130');
        expect(worst.used).toBe(0);
    });
});

describe('gpuStatsCsv', () => {
    it('emits the header alone for an empty history', () => {
        expect(gpuStatsCsv([])).toBe(GPU_STATS_CSV_HEADER);
    });

    it('carries the worst class into its three columns', () => {
        const rows = gpuStatsCsv([sampleWith(STARVING)]).split('\n');
        const columns = GPU_STATS_CSV_HEADER.split(',');
        const values = rows[1].split(',');

        expect(rows).toHaveLength(2);
        expect(values).toHaveLength(columns.length);
        expect(values[columns.indexOf('atlasWorstClass')]).toBe('90x130');
        expect(values[columns.indexOf('atlasWorstUsed')]).toBe('315');
        expect(values[columns.indexOf('atlasWorstSize')]).toBe('315');
    });

    // the perf pair is carried RAW, because batches/frame is a ratio of two deltas
    // and only the raw counters let the reader take it between any two samples
    it('carries the frame index and batch-draw tally', () => {
        const sample = { ...sampleWith(STARVING), frames: 4321, batchDraws: 8765 };
        const columns = GPU_STATS_CSV_HEADER.split(',');
        const values = gpuStatsCsv([sample]).split('\n')[1].split(',');

        expect(values).toHaveLength(columns.length);
        expect(values[columns.indexOf('frames')]).toBe('4321');
        expect(values[columns.indexOf('batchDraws')]).toBe('8765');
    });

    it('numbers its samples so an hourly soak read stays ordered', () => {
        const rows = gpuStatsCsv([
            sampleWith(STARVING),
            sampleWith(STARVING),
            sampleWith(STARVING),
        ]).split('\n');

        expect(rows.slice(1).map(row => row.split(',')[0])).toEqual(['0', '1', '2']);
    });
});

/*
 * Batches per frame is the ONE derived number in this overlay that is a ratio of two
 * deltas, and it is the acceptance signal for the 16-sampler-slot cliff (design §6's
 * perf-regression row, step-8 signal (e)). Every failure mode below is a way for it
 * to read plausible while measuring nothing.
 */
describe('batchesPerFrame', () => {
    const perfSample = (frames: number, batchDraws: number): GpuStats => ({
        ...sampleWith([]),
        frames,
        batchDraws,
    });

    it('divides the batch delta by the frame delta, not by the levels', () => {
        // 600 draws over the 60 frames since the last poll = 10 per frame. The LEVELS
        // are deliberately skewed away from that (800 / 160 = 5), because a warmup
        // that batched cheaply is exactly what makes the session average hide a
        // regression that started an hour in.
        expect(batchesPerFrame(perfSample(100, 200), perfSample(160, 800))).toBe(10);
    });

    it('reports 0 for the first poll and for a paused driver', () => {
        // no previous sample: there is no interval to average over yet
        expect(batchesPerFrame(undefined, perfSample(160, 1600))).toBe(0);
        // frames flat — a paused driver (the whole device-restart window) or a hidden
        // tab. Dividing here would be Infinity or NaN on the operator's screen.
        expect(batchesPerFrame(perfSample(160, 1600), perfSample(160, 1600))).toBe(0);
        expect(batchesPerFrame(perfSample(160, 1600), perfSample(160, 1900))).toBe(0);
    });
});
