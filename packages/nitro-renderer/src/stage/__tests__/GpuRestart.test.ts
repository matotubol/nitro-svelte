import { NitroLogger } from '@nitrodevco/nitro-api';
import type { Renderer } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrepareRenderer } from '../../utils/GetRenderer';
import type { GpuServiceWiring } from '../gpu/GpuService';
import { GpuService } from '../gpu/GpuService';

vi.mock('../../utils/GetRenderer', () => ({
    PrepareRenderer: vi.fn(),
}));

const prepareRenderer = vi.mocked(PrepareRenderer);

// destroy order is the contract under test: page-lifetime pins first, full destroy last
const makeFakeRenderer = () => ({
    scheduler: { destroy: vi.fn() },
    events: { destroy: vi.fn() },
    destroy: vi.fn(),
});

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
    beforeEach(() => {
        prepareRenderer.mockReset();
        vi.spyOn(NitroLogger, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('destroys the replaced renderer — pins first — before the new one exists', async () => {
        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        gpu.init(old as unknown as Renderer, wiring);

        prepareRenderer.mockImplementation(() => {
            // by the time the replacement is being created, the old renderer must be
            // fully unhooked: scheduler off Ticker.system, events off the document
            expect(old.scheduler.destroy).toHaveBeenCalled();
            expect(old.events.destroy).toHaveBeenCalled();
            expect(old.destroy).toHaveBeenCalled();

            return Promise.resolve(fresh as unknown as Renderer);
        });

        await gpu.restart();

        expect(gpu.renderer).toBe(fresh);
        expect(wiring.swapCanvas).toHaveBeenCalledWith(fresh);
        expect(wiring.resumeFrames).toHaveBeenCalled();
        expect(wiring.emitDeviceRestored).toHaveBeenCalled();
        // the replacement renderer is live: it must never be destroyed
        expect(fresh.destroy).not.toHaveBeenCalled();
    });

    it('a failed restart keeps frames paused and retries with backoff until it succeeds', async () => {
        vi.useFakeTimers();

        const old = makeFakeRenderer();
        const fresh = makeFakeRenderer();
        const wiring = makeWiring();
        const gpu = new GpuService();

        gpu.init(old as unknown as Renderer, wiring);

        prepareRenderer
            .mockRejectedValueOnce(new Error('adapter gone'))
            .mockResolvedValueOnce(fresh as unknown as Renderer);

        await gpu.restart();

        // no renderer to draw with: resuming would render on a destroyed device
        expect(wiring.resumeFrames).not.toHaveBeenCalled();
        expect(gpu.renderer).toBeNull();
        expect(prepareRenderer).toHaveBeenCalledTimes(1);

        // first backoff step lands and the retry succeeds
        await vi.advanceTimersByTimeAsync(1000);

        expect(prepareRenderer).toHaveBeenCalledTimes(2);
        expect(gpu.renderer).toBe(fresh);
        expect(wiring.resumeFrames).toHaveBeenCalledTimes(1);
        expect(wiring.emitDeviceRestored).toHaveBeenCalledTimes(1);
    });

    it('does not retry when auto-restart is off', async () => {
        vi.useFakeTimers();

        const wiring = makeWiring(false);
        const gpu = new GpuService();

        gpu.init(makeFakeRenderer() as unknown as Renderer, wiring);

        prepareRenderer.mockRejectedValue(new Error('adapter gone'));

        await gpu.restart();
        await vi.advanceTimersByTimeAsync(60000);

        expect(prepareRenderer).toHaveBeenCalledTimes(1);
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

        gpu.init(old as unknown as Renderer, wiring);

        prepareRenderer.mockResolvedValue(fresh as unknown as Renderer);

        await gpu.restart();

        expect(old.events.destroy).toHaveBeenCalled();
        expect(gpu.renderer).toBe(fresh);
        expect(wiring.resumeFrames).toHaveBeenCalled();
    });
});
