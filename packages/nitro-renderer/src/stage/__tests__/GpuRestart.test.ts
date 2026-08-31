import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Renderer, Texture, TextureSource } from 'pixi.js';
import { autoDetectRenderer, getTextureBatchBindGroup, RenderTexture } from 'pixi.js';
import type { MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    GetRenderer,
    PrepareRenderer,
    ReleaseRenderer,
    RequireRenderer,
} from '../../utils/GetRenderer';
import { TextureUtils } from '../../utils/TextureUtils';
import { BatchDrawTally } from '../gpu/BatchDrawTally';
import { BatchGroupCacheControl } from '../gpu/BatchGroupCacheControl';
import type { GpuServiceWiring } from '../gpu/GpuService';
import { GpuService } from '../gpu/GpuService';

// the REAL GetRenderer module runs here — restart coherence (GetRenderer never
// returning a corpse, ReleaseRenderer nulling the slot) is part of what is pinned;
// only pixi's renderer factory is mocked out
vi.mock('pixi.js', async importOriginal => ({
    ...(await importOriginal<typeof import('pixi.js')>()),
    autoDetectRenderer: vi.fn(),
}));

const autoDetect = vi.mocked(autoDetectRenderer);

// destroy order is the contract under test: page-lifetime pins first, full destroy,
// then the device-level teardown (view texture, context unconfigure, device.destroy)
const makeFakeRenderer = () => {
    const unconfigure = vi.fn();
    // pixi builds one BatcherPipe per renderer and `GpuService` taps it on adoption;
    // the fake carries the shape so a restart's re-adoption is observable
    const drawn = vi.fn();

    return {
        scheduler: { destroy: vi.fn() },
        events: { destroy: vi.fn() },
        renderPipes: { batch: { execute: drawn as (batch: never) => void } },
        drawn,
        // a submit sink, so an atlas page's one-time clear can actually succeed here:
        // without it every page mint fails into its catch and the atlas cases below
        // would have nothing but `spills` to observe
        render: vi.fn(),
        destroy: vi.fn(),
        canvas: { getContext: vi.fn(() => ({ unconfigure })) },
        gpu: { device: { destroy: vi.fn(), addEventListener: vi.fn() } },
        unconfigure,
    };
};

type FakeRenderer = ReturnType<typeof makeFakeRenderer>;

const asRenderer = (fake: FakeRenderer) => fake as unknown as Renderer;

// mirrors production boot: PrepareRenderer installs the renderer in the module slot,
// so ReleaseRenderer inside destroyRenderer has a real slot to clear
const installRenderer = async (fake: FakeRenderer): Promise<void> => {
    autoDetect.mockResolvedValueOnce(asRenderer(fake));

    await PrepareRenderer({ skipEvents: false });
};

const makeWiring = (autoRestart = true): GpuServiceWiring => ({
    getInitOptions: vi.fn(() => ({})),
    pauseFrames: vi.fn(),
    resumeFrames: vi.fn(),
    swapCanvas: vi.fn(),
    emitDeviceLost: vi.fn(),
    emitDeviceRestored: vi.fn(),
    shouldAutoRestart: vi.fn(() => autoRestart),
});

describe('GpuService.restart', () => {
    let createdCanvases: { id: number; width: number; height: number }[];
    let releaseCanvas: MockInstance<(canvas: HTMLCanvasElement) => void>;
    let destroyTexture: MockInstance<(texture: Texture | undefined | null) => void>;

    beforeEach(() => {
        autoDetect.mockReset();
        vi.spyOn(NitroLogger, 'error').mockImplementation(() => undefined);

        releaseCanvas = vi
            .spyOn(TextureUtils, 'releaseCanvas')
            .mockImplementation(() => undefined);
        destroyTexture = vi
            .spyOn(TextureUtils, 'destroyTexture')
            .mockImplementation(() => undefined);

        // node test env has no DOM; restart mints one fresh canvas per attempt.
        // ids keep the fakes structurally distinct for toHaveBeenCalledWith.
        createdCanvases = [];

        vi.stubGlobal('document', {
            createElement: () => {
                const canvas = { id: createdCanvases.length, width: 0, height: 0 };

                createdCanvases.push(canvas);

                return canvas;
            },
        });

        // drain the module slot so state never crosses tests
        const current = GetRenderer();

        if (current) ReleaseRenderer(current);
    });

    afterEach(() => {
        // release whatever a test installed: mirror of destroyRenderer's last step
        const current = GetRenderer();

        if (current) ReleaseRenderer(current);

        vi.restoreAllMocks();
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it('destroys the replaced renderer — pins first — before the new one exists', async () => {
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);

        autoDetect.mockImplementation(() => {
            // by the time the replacement is being created, the old renderer must be
            // fully unhooked: scheduler off Ticker.system, events off the document
            expect(old.scheduler.destroy).toHaveBeenCalled();
            expect(old.events.destroy).toHaveBeenCalled();
            expect(old.destroy).toHaveBeenCalled();

            return Promise.resolve(asRenderer(fresh));
        });

        await gpu.restart();

        expect(gpu.renderer).toBe(fresh);
        expect(GetRenderer()).toBe(asRenderer(fresh));
        expect(wiring.swapCanvas).toHaveBeenCalledWith(fresh);
        expect(wiring.resumeFrames).toHaveBeenCalled();
        expect(wiring.emitDeviceRestored).toHaveBeenCalled();
        // the replacement renderer is live: it must never be destroyed
        expect(fresh.destroy).not.toHaveBeenCalled();
    });

    /**
     * The replacement renderer gets its own `BatcherPipe`, so an instrument installed
     * only at `GpuService.init` measures the boot device and then nothing at all for
     * the rest of the session — `batchDraws` flat while the room keeps drawing, which
     * reads as the atlas working perfectly. `adoptRenderer` is the single place both
     * sites go through; this is the half of it that boot coverage cannot reach.
     */
    it('re-taps the batch pipe of the replacement renderer', async () => {
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);
        autoDetect.mockResolvedValue(asRenderer(fresh));

        await gpu.restart();

        const before = BatchDrawTally.count();

        fresh.renderPipes.batch.execute(undefined as never);

        expect(BatchDrawTally.count() - before).toBe(1);
        // and the draw still reached the pipe: the tap wraps, it does not replace
        expect(fresh.drawn).toHaveBeenCalledTimes(1);
    });

    it('a replaced device is destroy()ed and its canvas context unconfigured', async () => {
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);
        autoDetect.mockResolvedValue(asRenderer(fresh));

        await gpu.restart();

        // device.destroy is spec-guaranteed to free all allocations — it must run on
        // the clean path too, not only when renderer.destroy() throws
        expect(old.gpu.device.destroy).toHaveBeenCalled();
        expect(old.canvas.getContext).toHaveBeenCalledWith('webgpu');
        expect(old.unconfigure).toHaveBeenCalled();
        // clean destroy ran the view teardown itself: no hand-destroy
        expect(destroyTexture).not.toHaveBeenCalled();
    });

    it('a throwing destroy still hand-destroys the view texture and kills the device', async () => {
        const old = makeFakeRenderer();
        const viewTexture = { id: 'view-texture' };

        (old as unknown as { view: { texture: unknown } }).view = {
            texture: viewTexture,
        };
        old.destroy.mockImplementation(() => {
            throw new Error('device lost');
        });

        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);
        autoDetect.mockResolvedValue(asRenderer(fresh));

        await gpu.restart();

        // pixi's reversed destroy runner aborted before the view teardown: the
        // canvasCache 'destroy' eviction must be fired by hand
        expect(destroyTexture).toHaveBeenCalledWith(viewTexture);
        expect(old.gpu.device.destroy).toHaveBeenCalled();
        expect(gpu.renderer).toBe(fresh);
    });

    it('a failed restart leaves GetRenderer() undefined — never the corpse', async () => {
        const old = makeFakeRenderer();
        const wiring = makeWiring(false);
        const gpu = new GpuService();

        await installRenderer(old);

        expect(GetRenderer()).toBe(asRenderer(old));

        gpu.init(asRenderer(old), wiring);
        autoDetect.mockRejectedValue(new Error('adapter gone'));

        await gpu.restart();

        expect(gpu.renderer).toBeNull();
        expect(GetRenderer()).toBeUndefined();
        expect(() => RequireRenderer()).toThrow('renderer unavailable');
    });

    it('each failed attempt releases its own canvas; a canvas is never reused', async () => {
        vi.useFakeTimers();

        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);

        autoDetect
            .mockRejectedValueOnce(new Error('adapter gone'))
            .mockRejectedValueOnce(new Error('adapter gone'))
            .mockResolvedValueOnce(asRenderer(fresh));

        await gpu.restart();

        expect(createdCanvases).toHaveLength(1);
        expect(releaseCanvas).toHaveBeenCalledWith(createdCanvases[0]);

        await vi.advanceTimersByTimeAsync(1000);

        expect(createdCanvases).toHaveLength(2);
        expect(createdCanvases[1]).not.toBe(createdCanvases[0]);
        expect(releaseCanvas).toHaveBeenCalledWith(createdCanvases[1]);

        await vi.advanceTimersByTimeAsync(2000);

        expect(gpu.renderer).toBe(fresh);
        // the successful attempt's canvas is the live view: it must not be released
        expect(createdCanvases).toHaveLength(3);
        expect(releaseCanvas).not.toHaveBeenCalledWith(createdCanvases[2]);
        expect(autoDetect).toHaveBeenLastCalledWith(
            expect.objectContaining({ canvas: createdCanvases[2] }),
        );
    });

    it('a failed restart keeps frames paused and retries with backoff until it succeeds', async () => {
        vi.useFakeTimers();

        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);

        autoDetect
            .mockRejectedValueOnce(new Error('adapter gone'))
            .mockResolvedValueOnce(asRenderer(fresh));

        await gpu.restart();

        // no renderer to draw with: resuming would render on a destroyed device
        expect(wiring.resumeFrames).not.toHaveBeenCalled();
        expect(gpu.renderer).toBeNull();
        // one install + one failed restart attempt so far
        expect(autoDetect).toHaveBeenCalledTimes(2);

        // first backoff step lands and the retry succeeds
        await vi.advanceTimersByTimeAsync(1000);

        expect(autoDetect).toHaveBeenCalledTimes(3);
        expect(gpu.renderer).toBe(fresh);
        expect(GetRenderer()).toBe(asRenderer(fresh));
        expect(wiring.resumeFrames).toHaveBeenCalledTimes(1);
        expect(wiring.emitDeviceRestored).toHaveBeenCalledTimes(1);
    });

    it('does not retry when auto-restart is off', async () => {
        vi.useFakeTimers();

        const old = makeFakeRenderer();
        const wiring = makeWiring(false);
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);

        autoDetect.mockRejectedValue(new Error('adapter gone'));

        await gpu.restart();
        await vi.advanceTimersByTimeAsync(60000);

        // one install + exactly one restart attempt
        expect(autoDetect).toHaveBeenCalledTimes(2);
    });

    it('a destroy that throws on the lost device still unhooks the remaining pins', async () => {
        const old = makeFakeRenderer();

        old.scheduler.destroy.mockImplementation(() => {
            throw new Error('device lost');
        });
        old.destroy.mockImplementation(() => {
            throw new Error('device lost');
        });

        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);

        autoDetect.mockResolvedValue(asRenderer(fresh));

        await gpu.restart();

        expect(old.events.destroy).toHaveBeenCalled();
        expect(old.gpu.device.destroy).toHaveBeenCalled();
        expect(gpu.renderer).toBe(fresh);
        expect(wiring.resumeFrames).toHaveBeenCalled();
    });

    it('clears the batch bind-group cache with the replaced renderer — module caches never cross devices', async () => {
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);
        autoDetect.mockResolvedValue(asRenderer(fresh));

        // seed the patched module-level cache as a frame's batching would
        const src = { uid: 990_001, style: { uid: -990_001 } } as {
            uid: number;
            source?: unknown;
            style: { uid: number };
        };

        src.source = src;

        const group = getTextureBatchBindGroup([src as unknown as TextureSource], 1, 1);

        expect(BatchGroupCacheControl.stats().size).toBeGreaterThan(0);

        await gpu.restart();

        // dead-device groups are destroyed immediately — no graveyard: there is
        // no next flush for a dead device's groups to be held for
        expect(BatchGroupCacheControl.stats().size).toBe(0);
        expect(BatchGroupCacheControl.stats().graveyard).toBe(0);
        expect((group as unknown as { resources: unknown }).resources).toBeNull();
        expect(gpu.renderer).toBe(fresh);
    });

    it('invalidates the atlas with the arena — pages belong to the dead device', async () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);
        autoDetect.mockResolvedValue(asRenderer(fresh));

        // A REAL page and a REAL slot on the dying device. Observing only `spills`
        // move would pin nothing about the semantics: an invalidateAll whose entire
        // body was `this._spills = 0`, and equally one that destroyed every page,
        // would both satisfy that.
        const held = gpu.leaseAvatarTarget(90, 130);
        const page = create.mock.results
            .map(result => result.value as RenderTexture)
            .find(texture => texture.width === 2048);

        expect(gpu.isAtlasSlot(held.texture)).toBe(true);
        expect(gpu.atlasStats).toMatchObject({
            pages: 1,
            slotsLive: 1,
            spillsAtCap: 0,
            spillsNoDevice: 0,
        });

        await gpu.restart();

        // invalidateAll ran beside the arena's: refs dropped and counters zeroed...
        expect(gpu.atlasStats).toEqual({
            pages: 0,
            slotsLive: 0,
            slotsFree: 0,
            spillsAtCap: 0,
            spillsNoDevice: 0,
            // NOT zeroed with the rest: it is the lifetime proof that idle page
            // reclaim runs at all, and it is read across restarts
            pagesReclaimed: 0,
            bytes: 0,
        });
        // ...the generation bumped, so the pre-restart lease is dead and the next
        // compose re-leases instead of painting into an orphan page...
        expect(held.alive).toBe(false);
        // ...and every JS view onto the dead page is RETIRED, not merely dropped. The
        // slot the caller still holds keeps `_source` pointing at the page, and pixi
        // checks `destroyed` nowhere on the bind path — so on the new device's first
        // frame `GpuTextureSystem.initSource` would find no `_gpuData[renderer.uid]`
        // and allocate a fresh 2048² page: 16.78 MB nothing references, `atlas.bytes`
        // reads 0 for, `destroyTexture` refuses (the brand is not generation-scoped)
        // and `GCSystem` never unloads (`autoGarbageCollect: false` is skipped by both
        // of its sweeps). Shrinking the orphan is what caps that at 1x1.
        expect(page).toBeDefined();
        expect(held.texture.destroyed).toBe(true);
        expect(page!.destroyed).toBe(true);
        expect(page!.source.width).toBe(1);
        expect(page!.source.height).toBe(1);
        // destroy(FALSE) throughout: destroy(true) would null `_source`, and
        // `Batcher.break` reads `texture._source.uid` unconditionally, turning a stale
        // sprite from a leak into a throw on the first frame after every restart
        expect(page!.source.destroyed).toBe(false);
        // and still no GPU destroy through the sanctioned route (destroyTexture is a
        // noop spy in this suite, so the page-object checks alone would not catch one)
        expect(destroyTexture).not.toHaveBeenCalledWith(page);
        expect(gpu.renderer).toBe(fresh);
    });

    // The retire is a GPU destroy reached through pixi's own listener chain — a page
    // source is managed, so `resize` emits into GpuTextureSystem.onSourceResize, which
    // calls gpuData.destroy() on the 2048² GPUTexture (GpuTextureSystem.mjs:138-148).
    // On the uncapturederror auto-restart path the device is still WORKING when that
    // happens, so nothing but the ORDER of restart's own lines keeps it from being a
    // destroy-while-bound. That order is asserted here, not in a comment.
    it('retires the atlas inside the paused window, before the batch-group clear', async () => {
        const create = vi.spyOn(RenderTexture, 'create');
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        await installRenderer(old);
        gpu.init(asRenderer(old), wiring);
        autoDetect.mockResolvedValue(asRenderer(fresh));

        // a real page, and a lease still outstanding so it has a slot to retire
        gpu.leaseAvatarTarget(90, 130);

        const page = create.mock.results
            .map(result => result.value as RenderTexture)
            .find(texture => texture.width === 2048);

        expect(page).toBeDefined();

        // seed the patched module-level batch cache the way a frame's batching would:
        // these are the groups that still reference a page source when it shrinks
        const src = { uid: 990_002, style: { uid: -990_002 } } as {
            uid: number;
            source?: unknown;
            style: { uid: number };
        };

        src.source = src;

        getTextureBatchBindGroup([src as unknown as TextureSource], 1, 1);

        expect(BatchGroupCacheControl.stats().size).toBeGreaterThan(0);

        // sampled AT the instant of the retire: the shrink IS the source's own
        // 'resize' emit, so this listener runs synchronously inside invalidateAll
        let pausesAtRetire = -1;
        let cachedGroupsAtRetire = -1;

        page!.source.on('resize', () => {
            pausesAtRetire = vi.mocked(wiring.pauseFrames).mock.calls.length;
            cachedGroupsAtRetire = BatchGroupCacheControl.stats().size;
        });

        await gpu.restart();

        // the retire really ran — without this the two samples below could both be
        // their initial -1 and still satisfy a sloppier assertion
        expect(page!.source.width).toBe(1);
        // frames were ALREADY paused, so no draw can bind the source while pixi
        // destroys its GPUTexture. Mutation: hoist either invalidateAll above
        // `this._wiring.pauseFrames()` in GpuService.restart and this reads 0.
        expect(pausesAtRetire).toBe(1);
        // and the batch groups holding that source were still cached, i.e. the retire
        // happens INSIDE the window BatchGroupCacheControl.clear() closes. Mutation:
        // move the invalidateAll pair below `this.destroyRenderer(previous)` — which
        // clears the cache — and this reads 0.
        expect(cachedGroupsAtRetire).toBeGreaterThan(0);
        // ...and the clear did follow, so nothing is left referencing the corpse
        expect(BatchGroupCacheControl.stats().size).toBe(0);
        expect(gpu.renderer).toBe(fresh);
    });

    it('device loss invokes every onDeviceLost callback (previewer, shared L2)', async () => {
        let signalLost: () => void = () => undefined;
        const lost = new Promise<void>(resolve => {
            signalLost = resolve;
        });
        const old = makeFakeRenderer();

        (old.gpu.device as unknown as { lost: Promise<void> }).lost = lost;

        // autoRestart off isolates the loss dispatch from the restart machinery
        const wiring = makeWiring(false);
        const gpu = new GpuService();

        gpu.init(asRenderer(old), wiring);

        // stand-ins for the two NitroStage-wired handlers: the previewer's bound-
        // canvas release and the avatar manager's shared composed-frame clear
        const releasePreviewCanvases = vi.fn();
        const clearSharedComposedFrames = vi.fn();

        gpu.onDeviceLost(releasePreviewCanvases);
        gpu.onDeviceLost(clearSharedComposedFrames);

        signalLost();
        await lost;
        await Promise.resolve();

        expect(releasePreviewCanvases).toHaveBeenCalledTimes(1);
        expect(clearSharedComposedFrames).toHaveBeenCalledTimes(1);
        expect(wiring.emitDeviceLost).toHaveBeenCalledTimes(1);
    });
});
