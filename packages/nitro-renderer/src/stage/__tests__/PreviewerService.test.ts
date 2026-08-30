import { RoomId, RoomObjectCategoryEnum, Vector3d } from '@nitrodevco/nitro-api';
import { type Container, Ticker } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { TextureUtils } from '../../utils/TextureUtils';
import { FrameClock } from '../frame/FrameClock';
import { FrameDriver } from '../frame/FrameDriver';
import { GpuService } from '../gpu/GpuService';
import { RoomSpecialIds, RoomStage } from '../room/RoomStage';
import type { PreviewBlitBackend } from '../services/PreviewerService';
import { PreviewerService } from '../services/PreviewerService';

// GetConfigValue reads window.NitroParsedConfig; node tests stub it empty
(
    globalThis as unknown as { window: { NitroParsedConfig: Record<string, unknown> } }
).window ??= { NitroParsedConfig: {} };

const FAKE_TICKER = {} as Ticker;

const makeHarness = () => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => {}, 32);
    const unregistered: RoomStage[] = [];
    const createdIds: number[] = [];
    const createRoom = (roomId: number): RoomStage => {
        createdIds.push(roomId);

        return new RoomStage(roomId, {
            gpu,
            driver,
            unregister: room => unregistered.push(room),
        });
    };
    const blits: { scene: Container; canvas: HTMLCanvasElement }[] = [];
    const released: HTMLCanvasElement[] = [];
    const blitter: PreviewBlitBackend = {
        blit: (scene, canvas) => blits.push({ scene, canvas }),
        release: canvas => released.push(canvas),
    };
    const previewer = new PreviewerService({ gpu, createRoom, blitter });
    const tick = () => previewer.renderHook(driver.clock, FAKE_TICKER);
    // FrameClock.time reads the shared ticker; stamp checks are animation-cadence gated
    const advance = (ms: number) => {
        Ticker.shared.lastTime += ms;
    };

    return {
        gpu,
        driver,
        previewer,
        tick,
        advance,
        blits,
        released,
        createdIds,
        unregistered,
    };
};

const fakeCanvas = (): HTMLCanvasElement =>
    ({ width: 170, height: 130 }) as HTMLCanvasElement;

describe('PreviewerService', () => {
    it('creates rooms in the previewer id namespace, detached from any stage root', () => {
        const { previewer, createdIds } = makeHarness();
        const handle = previewer.create({ roomId: 7, width: 170, height: 130 });

        expect(createdIds).toEqual([RoomId.makeRoomPreviewerId(7)]);
        expect(handle.room.id).toBe(RoomId.makeRoomPreviewerId(7));
        // never setActiveRoom'd: the preview scene must not hang off a parent
        expect(handle.room.scene.container.parent).toBeNull();
        // the fixed 7x7 preview plan applied (wall protocol only exists post-parse)
        expect(handle.room.wallProtocol).toBeDefined();
    });

    it('blits only on dirty frames: initial bind, then explicit or visual changes', () => {
        const { previewer, tick, blits } = makeHarness();
        const handle = previewer.create({ roomId: 1, width: 170, height: 130 });
        const canvas = fakeCanvas();

        handle.bindCanvas(canvas);
        tick();

        expect(blits).toHaveLength(1);

        // clean frames: same stamp, no dirty flag -> no redraw
        tick();
        tick();

        expect(blits).toHaveLength(1);

        // pan changes the world transform -> stamp moves -> redraw
        handle.setCanvasOffset(5, 3);
        tick();

        expect(blits).toHaveLength(2);

        tick();

        expect(blits).toHaveLength(2);
    });

    it('redraws when an object in the room changes (animation stand-in)', () => {
        const { previewer, tick, advance, blits } = makeHarness();
        const handle = previewer.create({ roomId: 2, width: 170, height: 130 });

        handle.bindCanvas(fakeCanvas());
        tick();
        tick();

        expect(blits).toHaveLength(1);

        // updateCounter bump = what an animating/moving object does every frame
        handle.room
            .getObject(RoomSpecialIds.ROOM, RoomObjectCategoryEnum.Room)
            ?.setLocation(new Vector3d(1, 1, 0));

        // same-tick check is gated: implicit changes surface at the animation cadence
        tick();

        expect(blits).toHaveLength(1);

        advance(FrameClock.ANIMATION_INTERVAL_MS);
        tick();

        expect(blits).toHaveLength(2);
    });

    it('an explicitly dirty preview blits the same tick, even inside the stamp window', () => {
        const { previewer, tick, blits } = makeHarness();
        const handle = previewer.create({ roomId: 6, width: 170, height: 130 });

        handle.bindCanvas(fakeCanvas());
        tick();

        expect(blits).toHaveLength(1);

        // no time advance: the stamp window is still closed, dirty must not wait for it
        handle.setCanvasOffset(9, 9);
        tick();

        expect(blits).toHaveLength(2);
    });

    it('paused previews neither run policy callbacks nor blit; resume forces a redraw', () => {
        const { previewer, tick, blits } = makeHarness();
        const handle = previewer.create({ roomId: 3, width: 170, height: 130 });
        const times: number[] = [];

        handle.onBeforeRender(time => times.push(time));
        handle.bindCanvas(fakeCanvas());
        tick();

        expect(blits).toHaveLength(1);
        expect(times).toHaveLength(1);

        handle.setPaused(true);
        tick();
        tick();

        expect(blits).toHaveLength(1);
        expect(times).toHaveLength(1);

        handle.setPaused(false);
        tick();

        expect(blits).toHaveLength(2);
        expect(times).toHaveLength(2);
    });

    it('runs multiple simultaneous previews with independent state', () => {
        const { previewer, tick, blits } = makeHarness();
        const catalog = previewer.create({ roomId: 1, width: 300, height: 200 });
        const inventory = previewer.create({ roomId: 2, width: 170, height: 130 });

        catalog.bindCanvas(fakeCanvas());
        inventory.bindCanvas(fakeCanvas());
        catalog.setZoom(0.5);

        expect(inventory.zoom).toBe(1);
        expect(catalog.room).not.toBe(inventory.room);

        tick();

        expect(blits).toHaveLength(2);

        // only the catalog changes; the inventory frame stays clean
        catalog.setCanvasOffset(2, 2);
        tick();

        expect(blits).toHaveLength(3);
    });

    it('dispose releases the canvas texture, unregisters the room and stops rendering', () => {
        const { previewer, tick, blits, released, unregistered } = makeHarness();
        const handle = previewer.create({ roomId: 4, width: 170, height: 130 });
        const canvas = fakeCanvas();

        handle.bindCanvas(canvas);
        tick();

        expect(previewer.liveCount).toBe(1);

        handle.dispose();

        expect(released).toEqual([canvas]);
        expect(unregistered).toHaveLength(1);
        expect(unregistered[0]).toBe(handle.room);
        expect(handle.room.disposed).toBe(true);
        expect(previewer.liveCount).toBe(0);

        const before = blits.length;

        tick();

        expect(blits).toHaveLength(before);
    });

    it('device loss releases every bound canvas texture but keeps the binding', () => {
        const { previewer, tick, blits } = makeHarness();
        const bound = previewer.create({ roomId: 8, width: 170, height: 130 });
        const unbound = previewer.create({ roomId: 9, width: 170, height: 130 });
        const canvas = fakeCanvas();

        bound.bindCanvas(canvas);
        tick();

        expect(blits).toHaveLength(1);

        const release = vi
            .spyOn(TextureUtils, 'releaseCanvas')
            .mockImplementation(() => undefined);

        previewer.handleDeviceLost();

        // only the bound canvas had a CanvasSource configured against the dead device
        expect(release).toHaveBeenCalledTimes(1);
        expect(release).toHaveBeenCalledWith(canvas);

        // the binding survives and the preview is dirty: the next tick repaints into
        // the same canvas (which now mints a fresh CanvasSource on blit)
        tick();

        expect(blits).toHaveLength(2);
        expect(blits[1]?.canvas).toBe(canvas);

        release.mockRestore();
        unbound.dispose();
        bound.dispose();
    });

    it('getObjectBounds ports the legacy formula: zoom around the world origin', () => {
        const { previewer } = makeHarness();
        const handle = previewer.create({ roomId: 5, width: 170, height: 130 });
        const world = handle.room.scene.world;

        // fake a handle with known unzoomed canvas bounds
        (handle.room.objects as { get: unknown }).get = () => ({
            screenBounds: () => ({
                x: world.position.x + 40,
                y: world.position.y + 20,
                width: 30,
                height: 10,
            }),
        });

        handle.setZoom(0.5);

        const bounds = handle.getObjectBounds(1, RoomObjectCategoryEnum.Floor);

        expect(bounds).toBeDefined();
        expect(bounds?.x).toBeCloseTo(world.position.x + 20);
        expect(bounds?.y).toBeCloseTo(world.position.y + 10);
        expect(bounds?.width).toBe(15);
        expect(bounds?.height).toBe(5);
    });
});
