import { Ticker } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { RoomObjectSpriteVisualization } from '../../room/object/visualization/RoomObjectSpriteVisualization';
import { resolveMaxFPS } from '../config/StageConfig';
import { FrameClock } from '../frame/FrameClock';
import { FrameDriver } from '../frame/FrameDriver';
import { RasterQueue } from '../frame/RasterQueue';
import { GpuService } from '../gpu/GpuService';
import { type PlaneNode } from '../scene/PlaneNode';
import { RoomStage } from '../room/RoomStage';

// GetConfigValue reads window.NitroParsedConfig; node tests stub it empty
(globalThis as unknown as { window: { NitroParsedConfig: Record<string, unknown> } }).window ??= { NitroParsedConfig: {} };

const FAKE_TICKER = {} as Ticker;

// FrameClock reads the shared ticker's lastTime; tests drive it as absolute ms
const setTime = (ms: number) => { Ticker.shared.lastTime = ms; };

// the frozen FurnitureVisualization/AvatarVisualization 41ms gate, semantics verbatim:
// step once per elapsed interval, clamp drift after long stalls
class GatedAnimationStandIn {
    public animationFrames = 0;
    public updates = 0;
    private _lastUpdate = 0;

    public update(time: number): void {
        this.updates++;

        if (time < this._lastUpdate + FrameClock.ANIMATION_INTERVAL_MS) return;

        this._lastUpdate += FrameClock.ANIMATION_INTERVAL_MS;

        if (this._lastUpdate + FrameClock.ANIMATION_INTERVAL_MS < time) this._lastUpdate = time - FrameClock.ANIMATION_INTERVAL_MS;

        this.animationFrames++;
    }
}

// drives the REAL FrameDriver.tick pipeline without touching the global ticker loop
const runSimulation = (hz: number, durationMs: number) => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => { }, 32);
    const standIn = new GatedAnimationStandIn();

    let tickHookRuns = 0;

    driver.visualHooks.push(clock => standIn.update(clock.time));
    driver.visualHooks.push(() => { tickHookRuns++; });

    const tick = (driver as unknown as { tick(ticker: Ticker): void }).tick.bind(driver);
    const ticks = Math.round((durationMs * hz) / 1000);

    for (let i = 1; i <= ticks; i++) {
        setTime((i * 1000) / hz);
        tick(FAKE_TICKER);
    }

    return { standIn, tickHookRuns, frames: driver.clock.frame };
};

describe('frame cadence decoupling', () => {
    it('FrameClock names the cadence the frozen visualizations gate on', () => {
        // the frozen files keep their own constant; this guards against silent drift
        const frozen = (RoomObjectSpriteVisualization as unknown as { UPDATE_TIME_INCREASER: number }).UPDATE_TIME_INCREASER;

        expect(FrameClock.ANIMATION_INTERVAL_MS).toBe(41);
        expect(frozen).toBe(FrameClock.ANIMATION_INTERVAL_MS);
        expect(new FrameClock().animationIntervalMs).toBe(FrameClock.ANIMATION_INTERVAL_MS);
    });

    it('animation cadence is tick-rate independent: 120Hz and 60Hz step the same frames', () => {
        const at120 = runSimulation(120, 1000);
        const at60 = runSimulation(60, 1000);

        // per-tick hooks ride the tick rate...
        expect(at120.tickHookRuns).toBe(120);
        expect(at60.tickHookRuns).toBe(60);
        expect(at120.standIn.updates).toBe(120);
        expect(at60.standIn.updates).toBe(60);
        expect(at120.frames).toBe(120);
        expect(at60.frames).toBe(60);

        // ...while gated animation steps only at the 24fps cadence, at either rate
        expect(at120.standIn.animationFrames).toBe(at60.standIn.animationFrames);
        expect(at120.standIn.animationFrames).toBe(Math.floor(1000 / FrameClock.ANIMATION_INTERVAL_MS));
    });
});

describe('fps.limit config mapping', () => {
    it('absent, zero or invalid values mean uncapped (pixi maxFPS = 0)', () => {
        expect(resolveMaxFPS(undefined)).toBe(0);
        expect(resolveMaxFPS(null)).toBe(0);
        expect(resolveMaxFPS(0)).toBe(0);
        expect(resolveMaxFPS('0')).toBe(0);
        expect(resolveMaxFPS(-30)).toBe(0);
        expect(resolveMaxFPS(NaN)).toBe(0);
        expect(resolveMaxFPS('smooth')).toBe(0);
    });

    it('a positive value caps at that rate; url-string configs parse', () => {
        expect(resolveMaxFPS(60)).toBe(60);
        expect(resolveMaxFPS(144)).toBe(144);
        expect(resolveMaxFPS('120')).toBe(120);
    });

    it('an explicit init option wins over the config value', () => {
        expect(resolveMaxFPS(60, 30)).toBe(30);
        expect(resolveMaxFPS(60, 0)).toBe(0);
        expect(resolveMaxFPS(undefined, 90)).toBe(90);
    });
});

// classic left-door model shared with the raster recovery suite
const MODEL = [
    'xxxxxx',
    'xx0000',
    'x00000',
    'xx0000',
    'xx0000',
    'xxxxxx',
].join('\r');

type StageInternals = {
    _planes: PlaneNode[];
    planeExternals(node: PlaneNode, scale: number): string;
};

const makeSealedStage = (baseTime: number) => {
    setTime(baseTime);

    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => { }, 32);
    const stage = new RoomStage(1, { gpu, driver, unregister: () => { } });

    stage.parseFloorPlan(MODEL, -1);

    const internals = stage as unknown as StageInternals;
    const eligible = internals._planes.filter(plane => plane.rasterEligible);

    // seal every plane at its current signature = the idle steady state after load
    for (const plane of eligible) plane.sealRaster(plane.rasterSignature(64, internals.planeExternals(plane, 64)), 64);

    const visuals = () => { for (const hook of driver.visualHooks) hook(driver.clock, FAKE_TICKER); };

    return { stage, driver, eligible, visuals };
};

describe('plane signature checks at the animation cadence', () => {
    it('idle frames inside the window skip the signature walk; the window reopens it', () => {
        const { driver, eligible, visuals } = makeSealedStage(10_000);

        expect(eligible.length).toBeGreaterThan(0);

        // first frame always syncs; everything is sealed, so nothing enqueues
        visuals();

        expect(driver.raster.size).toBe(0);

        // invalidate one plane mid-window: the gated check must not see it yet
        eligible[0].markDirty();
        visuals();

        expect(driver.raster.size).toBe(0);

        // one animation interval later the check runs and picks it up
        setTime(10_000 + FrameClock.ANIMATION_INTERVAL_MS);
        visuals();

        expect(driver.raster.size).toBe(1);
    });

    it('a geometry move (zoom) bypasses the gate: re-raster starts the same tick', () => {
        const { stage, driver, visuals } = makeSealedStage(20_000);

        visuals();

        expect(driver.raster.size).toBe(0);

        // zoom out mid-window; the projection epoch bump must sync immediately
        stage.camera.setScale(32);
        visuals();

        expect(driver.raster.size).toBeGreaterThan(0);
    });
});

describe('render-on-demand frame stamp', () => {
    it('idle ticks hold the stamp; camera, plane, and background changes move it', () => {
        const { stage, visuals } = makeSealedStage(30_000);

        visuals();

        const idle = stage.frameStamp;

        expect(Number.isNaN(idle)).toBe(false);

        // two more ticks inside the animation window: nothing on screen moved
        setTime(30_008);
        visuals();
        expect(stage.frameStamp).toBe(idle);

        setTime(30_016);
        visuals();
        expect(stage.frameStamp).toBe(idle);

        // camera pan must re-render the same tick it lands
        stage.scene.setCameraOffset(50, 60);
        visuals();

        const panned = stage.frameStamp;

        expect(panned).not.toBe(idle);

        // wall visibility flips plane sprites: a stamp input with no object counter
        stage.setPlaneVisibility(false);
        visuals();

        const wallsHidden = stage.frameStamp;

        expect(wallsHidden).not.toBe(panned);

        // background quad tint has no counter either; the stamp must still see it
        stage.scene.setBackgroundColor(0x123456);
        visuals();
        expect(stage.frameStamp).not.toBe(wallsHidden);
    });
});

describe('raster queue flush signal', () => {
    it('lastFlushed reports work per flush and resets on idle flushes', () => {
        const queue = new RasterQueue();

        expect(queue.lastFlushed).toBe(0);

        queue.enqueue(() => undefined);
        queue.enqueue(() => undefined);
        queue.flush(32);

        expect(queue.lastFlushed).toBe(2);

        queue.flush(32);

        expect(queue.lastFlushed).toBe(0);
    });
});
