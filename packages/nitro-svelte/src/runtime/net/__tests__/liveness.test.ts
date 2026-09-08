import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    LivenessWatchdog,
    WATCHDOG_PROBE_TIMEOUT_MS,
    WATCHDOG_SILENCE_MS,
    WATCHDOG_TICK_MS,
} from '../liveness';

/*
 * The watchdog's clock is the timestamps it is handed, never the tick count,
 * so a throttled tab whose interval fires late still judges correctly.
 */

const watchdog = () => {
    const hooks = { active: true };
    const onProbe = vi.fn<(requestId: number) => void>();
    const onDead = vi.fn();
    const dog = new LivenessWatchdog({ isActive: () => hooks.active, onProbe, onDead });

    return { dog, hooks, onProbe, onDead };
};

describe('LivenessWatchdog', () => {
    afterEach(() => vi.useRealTimers());

    it('probes once the silence threshold passes and declares death when the probe goes unanswered', () => {
        const { dog, onProbe, onDead } = watchdog();

        dog.noteInbound(0);
        dog.tick(WATCHDOG_SILENCE_MS - 1);

        expect(onProbe).not.toHaveBeenCalled();

        dog.tick(WATCHDOG_SILENCE_MS);

        expect(onProbe).toHaveBeenCalledWith(1);

        dog.tick(WATCHDOG_SILENCE_MS + WATCHDOG_PROBE_TIMEOUT_MS - 1);

        // one probe in flight at a time, and not dead a millisecond early
        expect(onProbe).toHaveBeenCalledTimes(1);
        expect(onDead).not.toHaveBeenCalled();

        dog.tick(WATCHDOG_SILENCE_MS + WATCHDOG_PROBE_TIMEOUT_MS);

        expect(onDead).toHaveBeenCalledTimes(1);
    });

    it('any inbound byte answers the probe — even seen by a late tick — and opens a fresh silence window', () => {
        const { dog, onProbe, onDead } = watchdog();

        dog.noteInbound(0);
        dog.tick(WATCHDOG_SILENCE_MS);
        dog.noteInbound(WATCHDOG_SILENCE_MS + 100);

        // the tick arrives well past the probe deadline, but traffic came first
        dog.tick(WATCHDOG_SILENCE_MS + WATCHDOG_PROBE_TIMEOUT_MS + 1_000);

        expect(onDead).not.toHaveBeenCalled();

        dog.tick(WATCHDOG_SILENCE_MS + 100 + WATCHDOG_SILENCE_MS - 1);

        expect(onProbe).toHaveBeenCalledTimes(1);

        dog.tick(WATCHDOG_SILENCE_MS + 100 + WATCHDOG_SILENCE_MS);

        expect(onProbe).toHaveBeenCalledTimes(2);
        expect(onProbe).toHaveBeenLastCalledWith(2);
    });

    it('probeNow probes at once, never twice, and only while active', () => {
        const { dog, hooks, onProbe, onDead } = watchdog();

        dog.noteInbound(0);
        dog.probeNow(1_000);
        dog.probeNow(1_500);

        expect(onProbe).toHaveBeenCalledTimes(1);

        dog.tick(1_000 + WATCHDOG_PROBE_TIMEOUT_MS);

        expect(onDead).toHaveBeenCalledTimes(1);

        hooks.active = false;
        dog.forgetProbe();
        dog.probeNow(50_000);
        dog.tick(100_000);

        expect(onProbe).toHaveBeenCalledTimes(1);
        expect(onDead).toHaveBeenCalledTimes(1);
    });

    it('forgetProbe drops the in-flight probe so the next connection starts clean', () => {
        const { dog, onDead } = watchdog();

        dog.noteInbound(0);
        dog.probeNow(1_000);
        dog.forgetProbe();
        dog.tick(1_000 + WATCHDOG_PROBE_TIMEOUT_MS);

        expect(onDead).not.toHaveBeenCalled();
    });

    it('armed, it ticks on one plain interval until stop()', () => {
        vi.useFakeTimers();

        const { dog, onProbe } = watchdog();

        dog.arm();
        dog.arm();

        expect(vi.getTimerCount()).toBe(1);

        dog.noteInbound(Date.now());
        vi.advanceTimersByTime(WATCHDOG_SILENCE_MS - WATCHDOG_TICK_MS);

        expect(onProbe).not.toHaveBeenCalled();

        vi.advanceTimersByTime(WATCHDOG_TICK_MS);

        expect(onProbe).toHaveBeenCalledTimes(1);

        dog.stop();

        expect(vi.getTimerCount()).toBe(0);
    });
});
