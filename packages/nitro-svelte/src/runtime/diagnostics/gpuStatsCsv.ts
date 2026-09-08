import type { GpuStats } from '@nitrodevco/nitro-renderer';

/*
 * The rune-free backing for `GpuStatsOverlay.svelte` — the soak's acceptance
 * instrument, split out so it can be pinned by a test. Everything the overlay
 * DERIVES from a stats sample lives here; the overlay owns only polling, the
 * rolling history and the DOM.
 *
 * It is here rather than inline in the component for one reason: a selector
 * whose value is read as an acceptance signal must be able to go red. Inline in
 * `.svelte` it was reachable by no test in this package, and it shipped
 * returning a constant.
 */

export type AtlasClassOccupancy = { key: string; used: number; size: number };

/*
 * The sample has no class with any cells — an atlas that has never minted a
 * page. Distinct from "every class is empty but sized", which reports a real
 * key at 0/size.
 */
export const NO_ATLAS_CLASS: AtlasClassOccupancy = { key: '-', used: 0, size: 0 };

/**
 * The most-occupied atlas class by `used / size`, and the number step 8 accepts
 * on (< 0.9). The global `slotsFree` cannot serve it: at the page cap a class
 * holding no page of its own spills every lease while thousands of another
 * class's cells sit free, so the roll-up reads healthy at the exact moment the
 * atlas is starving.
 *
 * The comparison cross-multiplies rather than dividing, so it needs a SEEDED
 * candidate: against a zero-size sentinel every comparison collapses to
 * `used * 0 <= 0 * size` -> `0 <= 0` and no entry can ever win. `NO_ATLAS_CLASS`
 * is the empty-atlas answer, never a starting candidate. Ties keep the earlier
 * entry, which is `canonicalSizes()` order.
 */
export const worstAtlasClass = (sample: GpuStats): AtlasClassOccupancy => {
    let worst: AtlasClassOccupancy | undefined;

    for (const entry of sample.atlas.classes) {
        if (!entry.size) continue;
        if (worst && entry.used * worst.size <= worst.used * entry.size) continue;

        worst = entry;
    }

    return worst ?? NO_ATLAS_CLASS;
};

/*
 * Batches per frame between two polls — design §6's perf-regression gate and the
 * step-8 signal the 16-sampler-slot cliff shows up in, and the ONE number in this
 * overlay that is a ratio of two deltas rather than a level.
 *
 * Both terms are monotonic, so the delta is the honest per-frame figure for the
 * interval; the levels themselves are session totals and say nothing about now.
 * Zero frames elapsed is not "zero batches per frame" — a paused driver (the whole
 * device-restart window) and a stalled tab both sit there — so it reports 0 and the
 * reader sees a flat line rather than a division by zero.
 */
export const batchesPerFrame = (
    previous: GpuStats | undefined,
    next: GpuStats,
): number => {
    if (!previous) return 0;

    const frames = next.frames - previous.frames;

    if (frames <= 0) return 0;

    return (next.batchDraws - previous.batchDraws) / frames;
};

export const GPU_STATS_CSV_HEADER =
    'sample,frames,batchDraws,submits,composes,batchBG,batchEv,batchCol,batchGrave,' +
    'gpuHash,gpuPruned,managedSources,sourceTombstones,leases,' +
    'arenaBytes,atlasPages,atlasLive,atlasFree,atlasSpillCap,' +
    'atlasSpillNoDevice,atlasReclaimed,atlasBytes,atlasWorstClass,' +
    'atlasWorstUsed,atlasWorstSize,errors';

/**
 * The rolling sample log as CSV — the soak reads this overlay hourly and a
 * baseline should never have to be transcribed by hand. Column order is the
 * header above; one walk of the class table per row, not three.
 */
export const gpuStatsCsv = (history: readonly GpuStats[]): string =>
    [
        GPU_STATS_CSV_HEADER,
        ...history.map((sample, index) => {
            const worst = worstAtlasClass(sample);

            return [
                index,
                sample.frames,
                sample.batchDraws,
                sample.submits,
                sample.composes,
                sample.batchBindGroups.size,
                sample.batchBindGroups.evictions,
                sample.batchBindGroups.collisions,
                sample.batchBindGroups.graveyard,
                sample.gpuBindGroupHash.size,
                sample.gpuBindGroupHash.pruned,
                sample.managedSources,
                sample.sourceTombstones,
                sample.leases,
                sample.arenaBytes,
                sample.atlas.pages,
                sample.atlas.slotsLive,
                sample.atlas.slotsFree,
                sample.atlas.spillsAtCap,
                sample.atlas.spillsNoDevice,
                sample.atlas.pagesReclaimed,
                sample.atlas.bytes,
                worst.key,
                worst.used,
                worst.size,
                sample.errorCount,
            ].join(',');
        }),
    ].join('\n');
