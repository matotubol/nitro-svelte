import type { Ticker } from 'pixi.js';

import { GetTicker } from '../../utils/GetTicker';
import type { GpuService } from '../gpu/GpuService';
import { FrameClock } from './FrameClock';
import { RasterQueue } from './RasterQueue';

export type FrameHook = (clock: FrameClock, ticker: Ticker) => void;

// The ONE ticker callback of the stage core. Phase order: ingest -> logic -> visuals ->
// raster -> render -> emit -> reclaim; a frame that starts always ends with reclaim.flush().
// A timer-based stall pump backs the reclaim phase: the ticker is rAF-driven and hidden
// tabs stop rAF entirely while socket-driven disposals keep queueing destroys.
export class FrameDriver {
    // pump cadence; browsers throttle hidden-tab timers to ~1/min, which still bounds
    // the reclaim backlog to a minute of churn instead of a whole day
    private static readonly STALL_PUMP_INTERVAL_MS = 1000;
    // no completed tick for this long counts as a stalled frame loop
    private static readonly STALL_THRESHOLD_MS = 2000;
    // a healthy device-restart pause resolves in well under this; a pause that
    // outlives it means the restart died and reclaim must drain regardless
    private static readonly PAUSE_GRACE_MS = 5000;

    public readonly clock = new FrameClock();
    public readonly raster = new RasterQueue();
    // stubbed phase hooks; M1+ fills these
    public readonly ingestHooks: FrameHook[] = [];
    public readonly logicHooks: FrameHook[] = [];
    public readonly visualHooks: FrameHook[] = [];
    public readonly rasterHooks: FrameHook[] = [];
    public readonly renderHooks: FrameHook[] = [];

    private _gpu: GpuService;
    private _emitFrame: () => void;
    private _rasterBudget: number;
    private _tickFn: ((ticker: Ticker) => void) | null = null;
    private _paused = false;
    private _lastTickAt = 0;
    private _pausedAt = 0;
    private _pumpTimer: ReturnType<typeof setInterval> | null = null;

    constructor(gpu: GpuService, emitFrame: () => void, rasterBudget: number) {
        this._gpu = gpu;
        this._emitFrame = emitFrame;
        this._rasterBudget = rasterBudget;
    }

    public get paused(): boolean {
        return this._paused;
    }

    public start(): void {
        if (this._tickFn) return;

        this._tickFn = ticker => this.tick(ticker);
        this._lastTickAt = performance.now();

        GetTicker().add(this._tickFn);

        this._pumpTimer = setInterval(
            () => this.pumpWhenStalled(),
            FrameDriver.STALL_PUMP_INTERVAL_MS,
        );
    }

    public stop(): void {
        if (!this._tickFn) return;

        GetTicker().remove(this._tickFn);

        this._tickFn = null;

        if (this._pumpTimer !== null) {
            clearInterval(this._pumpTimer);

            this._pumpTimer = null;
        }
    }

    // pause blocks the whole frame, reclaim included — required during device restart
    public pause(): void {
        if (!this._paused) this._pausedAt = performance.now();

        this._paused = true;
    }

    public resume(): void {
        this._paused = false;
    }

    // Reclaim-only fallback for a frame loop that is not ticking: hidden tab (rAF
    // stopped) or a dead device with no successful restart. Everything queued for
    // reclaim is generation-guarded or device-agnostic, so flushing off-frame is
    // safe — no render submits are in flight when no frames run. A paused driver
    // gets a grace window first so a live restart is never raced.
    private pumpWhenStalled(): void {
        const now = performance.now();
        const hidden = typeof document !== 'undefined' && document.hidden;
        const stalled = now - this._lastTickAt >= FrameDriver.STALL_THRESHOLD_MS;

        if (!hidden && !stalled) return;
        if (this._paused && now - this._pausedAt < FrameDriver.PAUSE_GRACE_MS) return;

        this._gpu.flushFrame();
    }

    private tick(ticker: Ticker): void {
        if (this._paused) return;

        this._lastTickAt = performance.now();

        this.clock.advance();

        this.runHooks(this.ingestHooks, ticker);
        this.runHooks(this.logicHooks, ticker);
        this.runHooks(this.visualHooks, ticker);

        this.runHooks(this.rasterHooks, ticker);
        this.raster.flush(this._rasterBudget);

        this.runHooks(this.renderHooks, ticker);

        this._emitFrame();

        this._gpu.flushFrame();
    }

    private runHooks(hooks: FrameHook[], ticker: Ticker): void {
        for (const hook of hooks) hook(this.clock, ticker);
    }
}
