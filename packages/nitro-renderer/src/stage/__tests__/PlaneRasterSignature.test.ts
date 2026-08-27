import type { Ticker } from 'pixi.js';
import { Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { IsoProjection } from '../coords/IsoProjection';
import { FrameDriver } from '../frame/FrameDriver';
import { RasterQueue } from '../frame/RasterQueue';
import { GpuService } from '../gpu/GpuService';
import { PLANE_TYPE, PlaneNode } from '../scene/PlaneNode';
import { PlaneRasterizer } from '../scene/PlaneRasterizer';
import { RoomStage } from '../room/RoomStage';

// GetConfigValue reads window.NitroParsedConfig; node tests stub it empty
(globalThis as unknown as { window: { NitroParsedConfig: Record<string, unknown> } }).window ??= { NitroParsedConfig: {} };

const FAKE_TICKER = {} as Ticker;

// floor whose normal faces the scene camera, so updateGeometry keeps it visible
const makeFloor = (): PlaneNode =>
    new PlaneNode(PLANE_TYPE.FLOOR, { x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }, { x: 0, y: 4, z: 0 }, [], 1);

const projectFloor = (node: PlaneNode, scale: number): void => {
    node.updateGeometry(IsoProjection.createSceneProjection(scale));

    expect(node.projectionVisible).toBe(true);
};

const setup = (externals?: (node: PlaneNode, scale: number) => string) => {
    const backend = { rasterize: vi.fn(() => true) };
    const queue = new RasterQueue();
    const rasterizer = new PlaneRasterizer(queue, backend, externals);

    return { backend, queue, rasterizer };
};

describe('plane raster signature model', () => {
    it('is stable across no-op frames: repeated syncs enqueue nothing new', () => {
        const { backend, queue, rasterizer } = setup();
        const node = makeFloor();

        projectFloor(node, 64);

        const before = node.rasterSignature(64, 'ext');

        expect(rasterizer.sync([node], 64)).toBe(1);

        queue.flush(32);

        // several idle frames: signature unchanged, nothing re-enqueued
        for (let frame = 0; frame < 3; frame++) {
            expect(node.rasterSignature(64, 'ext')).toBe(before);
            expect(rasterizer.sync([node], 64)).toBe(0);
        }

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(1);
    });

    it('flips on every input class: geometry, scale, id, masks, manual invalidation, externals', () => {
        const node = makeFloor();

        projectFloor(node, 64);

        const base = () => node.rasterSignature(64, 'ext');
        const start = base();

        // geometry: reprojected corners at another zoom change the quad
        projectFloor(node, 32);
        expect(base()).not.toBe(start);
        projectFloor(node, 64);
        expect(base()).toBe(start);

        // scale is an input even with identical geometry
        expect(node.rasterSignature(32, 'ext')).not.toBe(start);

        // material plane id
        const id = node.id;

        node.id = '999';
        expect(base()).not.toBe(start);
        node.id = id;
        expect(base()).toBe(start);

        // mask set
        node.addRectangleMask(1, 2, 3, 4);
        const masked = base();

        expect(masked).not.toBe(start);

        // same set rebuilt (bitmap churn included) keeps the signature — no re-raster
        node.resetBitmapMasks();
        node.addBitmapMask('door', 1, 2);
        const withDoor = base();

        node.resetBitmapMasks();
        node.addBitmapMask('door', 1, 2);
        expect(base()).toBe(withDoor);

        // externals (material identity/readiness, generation) are part of the signature
        expect(node.rasterSignature(64, 'other')).not.toBe(base());

        // manual invalidation
        node.markDirty();
        expect(base()).not.toBe(withDoor);
    });

    it('externals change re-rasters a sealed plane (material lands late)', () => {
        let material = 'white-fallback';

        const { backend, queue, rasterizer } = setup(() => material);
        const node = makeFloor();

        projectFloor(node, 64);
        rasterizer.sync([node], 64);
        queue.flush(32);

        expect(rasterizer.sync([node], 64)).toBe(0);

        // 'room' assets arrive: texture identity flips, the white raster is stale
        material = 'wallpaper_a';

        expect(rasterizer.sync([node], 64)).toBe(1);

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(2);
        expect(rasterizer.sync([node], 64)).toBe(0);
    });

    it('an input change mid-flight self-heals: the stale raster is redone next frame', () => {
        const { backend, queue, rasterizer } = setup();
        const node = makeFloor();

        projectFloor(node, 64);
        rasterizer.sync([node], 64);

        // input moves while the job is queued; the job seals the signature it was
        // built FROM, so the raster it produced is recognizably stale
        node.markDirty();

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(1);
        expect(rasterizer.sync([node], 64)).toBe(1);

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(2);
        expect(rasterizer.sync([node], 64)).toBe(0);
    });

    it('a changed signature while queued enqueues the newer job, then converges', () => {
        const { backend, queue, rasterizer } = setup();
        const node = makeFloor();

        projectFloor(node, 64);

        expect(rasterizer.sync([node], 64)).toBe(1);

        node.markDirty();

        // same frame-budget window: the newer signature gets its own job
        expect(rasterizer.sync([node], 64)).toBe(1);

        queue.flush(32);

        expect(backend.rasterize).toHaveBeenCalledTimes(2);
        expect(rasterizer.sync([node], 64)).toBe(0);
        expect(node.queued).toBe(false);
    });

    it('generation bump in the externals invalidates every sealed plane', () => {
        let generation = 0;

        const { queue, rasterizer } = setup(() => `${generation}`);
        const nodes = [makeFloor(), makeFloor(), makeFloor()];

        for (const node of nodes) projectFloor(node, 64);

        rasterizer.sync(nodes, 64);
        queue.flush(32);

        expect(rasterizer.sync(nodes, 64)).toBe(0);

        generation++;

        expect(rasterizer.sync(nodes, 64)).toBe(3);
    });
});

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

type StageInternals = { _planes: PlaneNode[]; planeExternals(node: PlaneNode, scale: number): string };

describe('RoomStage.invalidateGpu as a generation bump', () => {
    it('drops leases and re-rasters every plane; sealed planes are otherwise left alone', () => {
        const { stage, driver } = makeStage();

        stage.parseFloorPlan(MODEL, -1);

        const internals = stage as unknown as StageInternals;
        const visible = internals._planes.filter(plane => plane.rasterEligible);

        expect(visible.length).toBeGreaterThan(0);

        // seal each plane with the exact signature the stage's rasterizer computes
        for (const plane of visible) plane.sealRaster(plane.rasterSignature(64, internals.planeExternals(plane, 64)), 64);

        // no-op frame: everything sealed, nothing enqueued
        for (const hook of driver.visualHooks) hook(driver.clock, FAKE_TICKER);

        expect(driver.raster.size).toBe(0);

        stage.invalidateGpu();

        // stale-generation leases are gone immediately (device may be dead)
        for (const plane of visible) expect(plane.sprite.texture).toBe(Texture.EMPTY);

        // and the generation, folded into the signature, re-rasters all of them
        for (const hook of driver.visualHooks) hook(driver.clock, FAKE_TICKER);

        expect(driver.raster.size).toBe(visible.length);
    });
});
