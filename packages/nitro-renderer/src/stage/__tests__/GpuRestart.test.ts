import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Renderer, Texture, TextureSource } from 'pixi.js';
import { autoDetectRenderer, getTextureBatchBindGroup } from 'pixi.js';
import type { MockInstance } from 'vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    GetRenderer,
    PrepareRenderer,
    ReleaseRenderer,
    RequireRenderer,
} from '../../utils/GetRenderer';
import { TextureUtils } from '../../utils/TextureUtils';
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

    return {
        scheduler: { destroy: vi.fn() },
        events: { destroy: vi.fn() },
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
