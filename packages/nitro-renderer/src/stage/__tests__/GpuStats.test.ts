import { describe, expect, it } from 'vitest';

import { ComposeTally } from '../../avatar/host/ComposeTally';
import { SubmitTally } from '../../utils/SubmitTally';
import { BatchGroupCacheControl } from '../gpu/BatchGroupCacheControl';
import type { GpuStats } from '../NitroStage';
import { NitroStage } from '../NitroStage';

// The observability contract of step 5: getGpuStats assembles every counter the
// soak overlay reads, works headless (no renderer -> zeros, never a throw), and
// the tallies are monotonic. The atlas struct is pinned all-zero until AtlasArena
// lands, so the overlay/soak scripts never change shape.
describe('NitroStage.getGpuStats', () => {
    it('returns the full GpuStats shape headless, with renderer-owned stats zeroed', () => {
        const stage = new NitroStage();
        // the type annotation IS the type test: a drifted shape fails typecheck
        const stats: GpuStats = stage.getGpuStats();

        expect(Object.keys(stats).sort()).toEqual([
            'arenaBytes',
            'atlas',
            'batchBindGroups',
            'composes',
            'errorCount',
            'gpuBindGroupHash',
            'leases',
            'managedSources',
            'sourceTombstones',
            'submits',
        ]);

        expect(stats.leases).toBe(0);
        expect(stats.arenaBytes).toBe(0);
        expect(stats.errorCount).toBe(0);
        // no renderer: the patched BindGroupSystem and the managed-texture hash
        // are unreachable, and both read as zeros instead of throwing
        expect(stats.gpuBindGroupHash).toEqual({ size: 0, pruned: 0 });
        expect(stats.managedSources).toBe(0);
        expect(stats.sourceTombstones).toBe(0);
        // struct in place for AtlasArena; all-zero until it lands
        expect(stats.atlas).toEqual({
            pages: 0,
            slotsLive: 0,
            slotsFree: 0,
            spills: 0,
            bytes: 0,
        });
        // the patched batcher cache is live even headless (import-safe module)
        expect(stats.batchBindGroups).toEqual(BatchGroupCacheControl.stats());
    });

    // the managed-texture hash is pixi's GCManagedHash: unload NULLS a slot and the
    // hash is only compacted at 10k nulls, so a live count must skip the tombstones.
    // Reading the public managedTextures getter's .length counted them as live.
    it('counts live managed sources and tombstones separately', () => {
        const stage = new NitroStage();

        (stage as unknown as { _renderer: unknown })._renderer = {
            texture: {
                _managedTextures: {
                    items: { 1: { uid: 1 }, 2: null, 3: { uid: 3 }, 4: null, 5: null },
                },
            },
        };

        const stats = stage.getGpuStats();

        expect(stats.managedSources).toBe(2);
        expect(stats.sourceTombstones).toBe(3);
    });

    it('reflects SubmitTally and ComposeTally as monotonic counters', () => {
        const stage = new NitroStage();
        const before = stage.getGpuStats();

        expect(before.submits).toBe(SubmitTally.count());
        expect(before.composes).toBe(ComposeTally.count());

        SubmitTally.note();
        SubmitTally.note();
        ComposeTally.note();

        const after = stage.getGpuStats();

        expect(after.submits - before.submits).toBe(2);
        expect(after.composes - before.composes).toBe(1);
    });
});
