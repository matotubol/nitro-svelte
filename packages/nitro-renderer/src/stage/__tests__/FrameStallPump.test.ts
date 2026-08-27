import type { Ticker } from 'pixi.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FrameDriver } from '../frame/FrameDriver';
import type { GpuService } from '../gpu/GpuService';

// start() registers on the real shared ticker, which wants rAF; node has none
(
    globalThis as { requestAnimationFrame?: (cb: (time: number) => void) => number }
).requestAnimationFrame ??= () => 0;
(
    globalThis as { cancelAnimationFrame?: (handle: number) => void }
).cancelAnimationFrame ??= () => undefined;

const FAKE_TICKER = {} as Ticker;

// the pump only needs flushFrame; the rest of GpuService never runs in these tests
const makeGpu = () => ({ flushFrame: vi.fn() });

const makeDriver = (gpu: ReturnType<typeof makeGpu>) =>
    new FrameDriver(gpu as unknown as GpuService, () => undefined, 32);

const tick = (driver: FrameDriver) =>
    (driver as unknown as { tick(ticker: Ticker): void }).tick(FAKE_TICKER);

describe('frame stall pump', () => {
    beforeEach(() => {
        vi.useFakeTimers({
            toFake: [
                'setInterval',
                'clearInterval',
                'setTimeout',
                'clearTimeout',
                'performance',
            ],
        });
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('flushes reclaim once the frame loop stops ticking', () => {
        const gpu = makeGpu();
        const driver = makeDriver(gpu);

        driver.start();

        // inside the stall threshold: the pump stays quiet
        vi.advanceTimersByTime(1000);
        expect(gpu.flushFrame).not.toHaveBeenCalled();

        // past it: every pump interval drains the queue
        vi.advanceTimersByTime(2000);
        expect(gpu.flushFrame.mock.calls.length).toBeGreaterThanOrEqual(1);

        driver.stop();
    });

    it('stays quiet while real ticks keep landing', () => {
        const gpu = makeGpu();
        const driver = makeDriver(gpu);

        driver.start();

        for (let i = 0; i < 5; i++) {
            tick(driver); // a full tick flushes on its own and restamps liveness
            vi.advanceTimersByTime(1000);
        }

        // only the ticks themselves flushed; the pump never fired
        expect(gpu.flushFrame).toHaveBeenCalledTimes(5);

        driver.stop();
    });

    it('grants a paused driver the restart grace window, then drains anyway', () => {
        const gpu = makeGpu();
        const driver = makeDriver(gpu);

        driver.start();
        driver.pause();

        // stalled but inside the pause grace: a live device restart is never raced
        vi.advanceTimersByTime(4000);
        expect(gpu.flushFrame).not.toHaveBeenCalled();

        // a pause outliving the grace means the restart died; reclaim must drain
        vi.advanceTimersByTime(2000);
        expect(gpu.flushFrame.mock.calls.length).toBeGreaterThanOrEqual(1);

        driver.stop();
    });

    it('stop() ends the pump', () => {
        const gpu = makeGpu();
        const driver = makeDriver(gpu);

        driver.start();
        driver.stop();

        vi.advanceTimersByTime(10000);
        expect(gpu.flushFrame).not.toHaveBeenCalled();
    });
});
