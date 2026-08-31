import type { Renderer } from 'pixi.js';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ComposeTally } from '../../avatar/host/ComposeTally';
import { SubmitTally } from '../../utils/SubmitTally';
import { BatchDrawTally } from '../gpu/BatchDrawTally';
import { BatchGroupCacheControl } from '../gpu/BatchGroupCacheControl';
import { GpuService } from '../gpu/GpuService';
import type { GpuStats } from '../NitroStage';
import { NitroStage } from '../NitroStage';

// the stage's own service; the atlas is not reachable any other way and the point of
// these cases is that the overlay reads THAT instance, not a parallel one
const serviceOf = (stage: NitroStage): GpuService =>
    (stage as unknown as { _gpu: GpuService })._gpu;

/*
 * The shape BatchDrawTally taps: pixi builds `renderer.renderPipes.batch` as a
 * `BatcherPipe`, and `executeInstructions` calls its `execute` once per batch
 * instruction — which is one `drawIndexed` on WebGPU and one `geometry.draw` on
 * WebGL. The inner `execute` here stands for that draw, so "the tally counted it"
 * and "the draw still happened" are separable assertions.
 */
const tappablePipe = () => {
    const drawn = vi.fn();
    const batch = { execute: drawn as (batch: never) => void };

    return {
        batch,
        drawn,
        renderer: { renderPipes: { batch } } as unknown as Renderer,
    };
};

// The observability contract of step 5: getGpuStats assembles every counter the
// soak overlay reads, works headless (no renderer -> zeros, never a throw), and
// the tallies are monotonic. Since step 6 the atlas struct is AtlasArena's live
// occupancy; it still reads all-zero headless, because a page cannot be minted
// without a device.
describe('NitroStage.getGpuStats', () => {
    it('returns the full GpuStats shape headless, with renderer-owned stats zeroed', () => {
        const stage = new NitroStage();
        // the type annotation IS the type test: a drifted shape fails typecheck
        const stats: GpuStats = stage.getGpuStats();

        expect(Object.keys(stats).sort()).toEqual([
            'arenaBytes',
            'atlas',
            'batchBindGroups',
            'batchDraws',
            'composes',
            'errorCount',
            'frames',
            'gpuBindGroupHash',
            'leases',
            'managedSources',
            'sourceTombstones',
            'submits',
        ]);

        expect(stats.leases).toBe(0);
        expect(stats.arenaBytes).toBe(0);
        expect(stats.errorCount).toBe(0);
        // no driver until init(): nothing has drawn, so the perf pair's denominator
        // is 0 rather than a stale index
        expect(stats.frames).toBe(0);
        // no renderer: the patched BindGroupSystem and the managed-texture hash
        // are unreachable, and both read as zeros instead of throwing
        expect(stats.gpuBindGroupHash).toEqual({ size: 0, pruned: 0 });
        expect(stats.managedSources).toBe(0);
        expect(stats.sourceTombstones).toBe(0);
        // AtlasArena with no device: no page was minted, so every number is zero —
        // but it is the arena's own zero, not a literal
        expect(stats.atlas).toMatchObject({
            pages: 0,
            slotsLive: 0,
            slotsFree: 0,
            spillsAtCap: 0,
            spillsNoDevice: 0,
            pagesReclaimed: 0,
            bytes: 0,
        });
        expect(stats.atlas).toEqual({
            ...serviceOf(stage).atlasStats,
            classes: serviceOf(stage).atlasClassStats(),
        });

        // per-class occupancy is carried too, and it is what step 8 reads: the global
        // slotsFree cannot answer "which class is starving" — at the cap a class with
        // no page of its own is refused beside thousands of another class's free cells
        expect(stats.atlas.classes.map(entry => entry.key)).toEqual([
            '90x130',
            '128x80',
            '192x120',
            '45x72',
            '64x50',
            '96x70',
            '64x70',
        ]);
        expect(stats.atlas.classes.every(entry => entry.size === 0)).toBe(true);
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

    it('reports the stage AtlasArena, not a hard-coded struct', () => {
        const stage = new NitroStage();
        const gpu = serviceOf(stage);

        // 90x130 is an atlas class, but headless there is no device to mint a page on:
        // the lease degrades to an arena texture and the refusal is counted. That the
        // number moves at all is the wiring pin — a hard-zero struct could not.
        gpu.leaseAvatarTarget(90, 130);

        expect(stage.getGpuStats().atlas.spillsNoDevice).toBe(1);
        // and it is counted under the RIGHT cause: a restart window is not a page
        // budget failure, and spillsAtCap is the number that must stay flat
        expect(stage.getGpuStats().atlas.spillsAtCap).toBe(0);

        // a non-canonical size is refused too, but is NOT a spill: resampled body parts
        // ask for those continuously, and a permanent slope would destroy the step-8
        // "spillsAtCap flat" acceptance signal
        gpu.leaseAvatarTarget(91, 130);

        expect(stage.getGpuStats().atlas.spillsNoDevice).toBe(1);
        expect(stage.getGpuStats().atlas.pages).toBe(0);
    });

    /**
     * The perf pair, and the reason it exists: design §6's regression row verifies
     * through "overlay batches/frame + frame time", and step-8 acceptance signal (e)
     * names draw calls per frame as the ONLY place the 16-sampler-slot cliff is
     * observable — a page count drifting from 4 toward 10 costs exactly what the
     * atlas was built to save while every other counter reads flat. Both terms are
     * carried monotonically and the reader differences them, so both have to be the
     * LIVE numbers here, not a placeholder that reads plausible forever.
     */
    it('carries the live batch-draw tally and the driver frame index', () => {
        const stage = new NitroStage();
        const pipe = tappablePipe();

        (stage as unknown as { _driver: unknown })._driver = {
            clock: { frame: 7 },
        };

        expect(stage.getGpuStats().frames).toBe(7);

        const before = stage.getGpuStats().batchDraws;

        expect(before).toBe(BatchDrawTally.count());

        BatchDrawTally.attach(pipe.renderer);
        pipe.batch.execute(undefined as never);
        pipe.batch.execute(undefined as never);

        expect(stage.getGpuStats().batchDraws - before).toBe(2);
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

/**
 * The instrument itself. It is a wrapper installed on the hottest call in the
 * renderer, so three things have to hold and each fails differently: it must count
 * once per draw (or the acceptance number is wrong), it must still perform the draw
 * (or the screen goes black), and it must not stack — `GpuService` attaches on boot
 * AND on every restart, and a second wrapper over the first would double every
 * subsequent count for the rest of the session.
 */
describe('BatchDrawTally', () => {
    it('counts one draw per batch and still issues it', () => {
        const pipe = tappablePipe();
        const before = BatchDrawTally.count();

        BatchDrawTally.attach(pipe.renderer);
        pipe.batch.execute('first' as never);
        pipe.batch.execute('second' as never);

        expect(BatchDrawTally.count() - before).toBe(2);
        // the tap forwards: a counter that swallowed the draw would read healthy
        // while nothing reached the device
        expect(pipe.drawn.mock.calls).toEqual([['first'], ['second']]);
    });

    it('is idempotent per renderer, so a restart cannot stack a second wrapper', () => {
        const pipe = tappablePipe();

        BatchDrawTally.attach(pipe.renderer);

        const wrapper = pipe.batch.execute;

        BatchDrawTally.attach(pipe.renderer);

        expect(pipe.batch.execute).toBe(wrapper);

        const before = BatchDrawTally.count();

        pipe.batch.execute(undefined as never);

        expect(BatchDrawTally.count() - before).toBe(1);
        expect(pipe.drawn).toHaveBeenCalledTimes(1);
    });

    it('leaves a renderer with no batch pipe alone', () => {
        const before = BatchDrawTally.count();

        expect(() => BatchDrawTally.attach({} as unknown as Renderer)).not.toThrow();
        expect(BatchDrawTally.count()).toBe(before);
    });

    /**
     * The dev gate, in BOTH directions, because a single-build test cannot see a
     * mutation in either. This is a tap on the hottest call in the renderer — one
     * closure per draw — so it must not exist in a production build; and dropping the
     * gate the other way (never installing) is the exact failure the instrument was
     * added to prevent, with `batchDraws` reading a flat, plausible 0 forever.
     */
    const attachWith = async (isDev: boolean) => {
        vi.resetModules();
        vi.doMock('../../utils/IsDev', () => ({ IS_DEV: isDev }));

        // one fresh module graph: the tally's counter is module state, so a stale
        // instance would answer for a gate this call never set
        const { BatchDrawTally: Tally } = await import('../gpu/BatchDrawTally');
        const pipe = tappablePipe();

        Tally.attach(pipe.renderer);

        const before = Tally.count();

        pipe.batch.execute(undefined as never);

        return { counted: Tally.count() - before, drawn: pipe.drawn.mock.calls.length };
    };

    afterEach(() => {
        vi.doUnmock('../../utils/IsDev');
        vi.resetModules();
    });

    it('counts in a dev build', async () => {
        expect(await attachWith(true)).toEqual({ counted: 1, drawn: 1 });
    });

    it('does not tap a production build at all', async () => {
        // the draw still happens; only the counting wrapper is absent
        expect(await attachWith(false)).toEqual({ counted: 0, drawn: 1 });
    });

    // the wiring: GpuService adopts a renderer in exactly two places, and an
    // instrument installed at only one of them reads healthy while measuring nothing
    it('is installed by GpuService.init', () => {
        const pipe = tappablePipe();

        new GpuService().init(pipe.renderer);

        const before = BatchDrawTally.count();

        pipe.batch.execute(undefined as never);

        expect(BatchDrawTally.count() - before).toBe(1);
    });
});
