import type { Ticker } from 'pixi.js';
import { describe, expect, it } from 'vitest';

import { FrameDriver } from '../frame/FrameDriver';
import { GpuService } from '../gpu/GpuService';
import { PLANE_TYPE, type PlaneNode } from '../scene/PlaneNode';
import { RoomStage } from '../room/RoomStage';

// GetConfigValue reads window.NitroParsedConfig; node tests stub it empty
(globalThis as unknown as { window: { NitroParsedConfig: Record<string, unknown> } }).window ??= { NitroParsedConfig: {} };

const FAKE_TICKER = {} as Ticker;

// classic left-door model: door notch at (1,2), dir 90
const MODEL = [
    'xxxxxx',
    'xx0000',
    'x00000',
    'xx0000',
    'xx0000',
    'xxxxxx',
].join('\r');

const makeStage = () => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => { }, 32);
    const stage = new RoomStage(1, { gpu, driver, unregister: () => { } });

    return { stage, driver };
};

const planesOf = (stage: RoomStage): PlaneNode[] => (stage as unknown as { _planes: PlaneNode[] })._planes;

describe('plane raster recovery (room-entry seal regression)', () => {
    it('a raster pass that cannot draw must not seal planes clean and blank', () => {
        const { stage, driver } = makeStage();

        stage.parseFloorPlan(MODEL, -1);

        const visible = planesOf(stage).filter(plane => plane.projectionVisible && plane.canBeVisible);

        expect(visible.length).toBeGreaterThan(0);

        // room-entry frame: visuals sync enqueues plane jobs, raster phase flushes them.
        // gpu.renderer is null here, exactly like a dead/failed device: nothing draws.
        for (const hook of driver.visualHooks) hook(driver.clock, FAKE_TICKER);

        driver.raster.flush(64);

        for (const plane of visible) {
            // blank plane must stay dirty (pre-fix it was sealed clean -> invisible wall)
            expect(plane.dirty).toBe(true);
            expect(plane.rasteredScale).toBe(-1);
            expect(plane.queued).toBe(false);
        }

        // and the next frame retries them instead of skipping "clean" blank planes
        for (const hook of driver.visualHooks) hook(driver.clock, FAKE_TICKER);

        expect(driver.raster.size).toBe(visible.length);
    });

    it('every visible wall projects a non-degenerate quad (legacy math parity guard)', () => {
        const { stage } = makeStage();

        stage.parseFloorPlan(MODEL, -1);

        for (const plane of planesOf(stage)) {
            if ((plane.type !== PLANE_TYPE.WALL) || !plane.projectionVisible) continue;

            const a = plane.cornerD.x - plane.cornerC.x;
            const b = plane.cornerD.y - plane.cornerC.y;
            const c = plane.cornerB.x - plane.cornerC.x;
            const d = plane.cornerB.y - plane.cornerC.y;

            // a wall with real extents must never collapse to a sliver on either axis
            if (plane.width > 4) expect(Math.abs(c) + Math.abs(d)).toBeGreaterThanOrEqual(2);
            if (plane.height > 4) expect(Math.abs(a) + Math.abs(b)).toBeGreaterThanOrEqual(2);

            expect(plane.width).toBeGreaterThan(0);
            expect(plane.height).toBeGreaterThan(0);
        }
    });
});
