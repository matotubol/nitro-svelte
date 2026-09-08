import { TimerBag } from '#base/lib/TimerBag';

/*
 * Liveness watchdog. The server's keep-alive is WS protocol-level, and the
 * browser answers those pings from its network process without waking the tab
 * — so a backgrounded tab looks alive while the server's outbound queue fills,
 * and a server that then aborts without a close frame leaves this side
 * readyState OPEN forever: onclose never fires and every send is silently
 * dropped at the readyState guards. The page-level answer: after
 * WATCHDOG_SILENCE_MS with no inbound traffic at all, send a
 * LatencyPingRequest (a live server always echoes, so a quiet navigator idle
 * never false-positives); a probe unanswered for WATCHDOG_PROBE_TIMEOUT_MS
 * declares the connection dead. The tick is a plain interval, never rAF: rAF
 * stops entirely while hidden, an interval still fires (~1/min under
 * throttling), and the checks compare timestamps, so an arbitrarily late tick
 * still lands correctly.
 */
export const WATCHDOG_TICK_MS = 1_000;
export const WATCHDOG_SILENCE_MS = 15_000;
export const WATCHDOG_PROBE_TIMEOUT_MS = 5_000;

export type LivenessHooks = {
    /** False while there is no open, ready connection to judge: ticks and probes then no-op. */
    isActive: () => boolean;
    /** Send the probe carrying this request id. */
    onProbe: (requestId: number) => void;
    /** A probe went unanswered for WATCHDOG_PROBE_TIMEOUT_MS. */
    onDead: () => void;
};

/** Judges liveness from the timestamps it is handed; the owner supplies the send and the verdict. */
export class LivenessWatchdog {
    // its own bag, so the owner can clear its reconnect timers without taking the watchdog with them
    private readonly timers = new TimerBag();
    private armed = false;
    private lastInboundAt = 0;
    private probeSentAt = 0;
    private probeId = 0;

    constructor(private readonly hooks: LivenessHooks) {}

    /** Armed once for the owner's whole life; each tick no-ops until the hooks say there is a connection to judge. */
    arm(): void {
        if (this.armed) return;

        this.armed = true;
        this.timers.interval(() => this.tick(Date.now()), WATCHDOG_TICK_MS);
    }

    stop(): void {
        if (!this.armed) return;

        this.armed = false;
        this.timers.disposeAll();
    }

    /** Inbound traffic of any kind, echo or not. */
    noteInbound(now: number): void {
        this.lastInboundAt = now;
    }

    /** The connection an in-flight probe was judging is gone; the next one starts clean. */
    forgetProbe(): void {
        this.probeSentAt = 0;
    }

    /** Probe at once (a tab back in the foreground), unless one is already in flight. */
    probeNow(now: number): void {
        if (!this.hooks.isActive()) return;
        if (this.probeSentAt) return;

        this.sendProbe(now);
    }

    /** One watchdog step — pure timestamp math, so a throttled late tick still judges correctly. */
    tick(now: number): void {
        if (!this.hooks.isActive()) return;

        if (this.probeSentAt) {
            // ANY inbound traffic since the probe answers it, echo or not
            if (this.lastInboundAt >= this.probeSentAt) this.probeSentAt = 0;
            else if (now - this.probeSentAt >= WATCHDOG_PROBE_TIMEOUT_MS)
                this.hooks.onDead();

            return;
        }

        if (now - this.lastInboundAt >= WATCHDOG_SILENCE_MS) this.sendProbe(now);
    }

    private sendProbe(now: number): void {
        this.probeSentAt = now;
        this.probeId += 1;

        this.hooks.onProbe(this.probeId);
    }
}
