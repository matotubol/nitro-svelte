import type {
    IGraphicAssetCollection,
    IRoomObjectSprite,
    IRoomObjectSpriteVisualization,
} from '@nitrodevco/nitro-api';
import { LegacyDataType, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';
import { describe, expect, it, vi } from 'vitest';

import { FrameDriver } from '../frame/FrameDriver';
import { GpuService } from '../gpu/GpuService';
import type { SnapshotLoader } from '../services/SnapshotService';
import { SnapshotService } from '../services/SnapshotService';

// GetConfigValue reads window.NitroParsedConfig; node tests stub it empty
(
    globalThis as unknown as { window: { NitroParsedConfig: Record<string, unknown> } }
).window ??= { NitroParsedConfig: {} };

// minimal collection: one layer whose asset lookup misses, so nothing draws
const makeCollection = (): IGraphicAssetCollection =>
    ({
        data: {
            type: 'test_item',
            visualizationType: 'furniture_static',
            logicType: 'furniture_basic',
            visualizations: [{ size: 64, layerCount: 1, angle: 45 }],
        },
        getAsset: () => undefined,
        addReference: () => {},
        removeReference: () => {},
    }) as unknown as IGraphicAssetCollection;

type LoaderState = { downloaded: boolean };

const makeLoader = (state: LoaderState, collection: IGraphicAssetCollection) => {
    const download = vi.fn((_type: string) => {
        state.downloaded = true;

        return Promise.resolve(true);
    });
    const loader: SnapshotLoader = {
        isLoaderType: () => true,
        getCollection: () => (state.downloaded ? collection : undefined),
        downloadAssetAsync: download,
        getCategoryForType: () => RoomObjectCategoryEnum.Floor,
        getAssetIconUrl: (type, colorIndex) => `icon://${type}/${colorIndex}`,
        getFurnitureFloorNameForTypeId: typeId => `floor_${typeId}`,
        getFurnitureFloorColorIndex: () => 3,
        getFurnitureWallNameForTypeId: (typeId, extra) =>
            `wall_${typeId}_${extra ?? ''}`,
        getFurnitureWallColorIndex: () => 5,
    };

    return { loader, download };
};

const makeService = (loader?: SnapshotLoader) => {
    const gpu = new GpuService();
    const driver = new FrameDriver(gpu, () => {}, 32);
    const service = new SnapshotService({
        gpu,
        raster: driver.raster,
        loader: loader ? () => loader : undefined,
    });

    return { gpu, driver, service };
};

const makeRecord = (overrides: Partial<IRoomObjectSprite> = {}): IRoomObjectSprite =>
    ({
        visible: true,
        texture: Texture.WHITE,
        relativeDepth: 0,
        alpha: 255,
        color: 0xffffff,
        offsetX: 0,
        offsetY: 0,
        blendMode: 'normal',
        filters: null,
        flipH: false,
        flipV: false,
        ...overrides,
    }) as unknown as IRoomObjectSprite;

const makeVisualization = (
    records: IRoomObjectSprite[],
): IRoomObjectSpriteVisualization =>
    ({ sprites: records }) as unknown as IRoomObjectSpriteVisualization;

describe('SnapshotService', () => {
    it('icon urls delegate straight to the content loader', () => {
        const state: LoaderState = { downloaded: true };
        const { loader } = makeLoader(state, makeCollection());
        const { service } = makeService(loader);

        expect(service.getFurnitureFloorIconUrl(42)).toBe('icon://floor_42/3');
        expect(service.getFurnitureWallIconUrl(9, 'blue')).toBe('icon://wall_9_blue/5');
    });

    it('awaits asset download, then resolves from the raster phase, not before', async () => {
        const state: LoaderState = { downloaded: false };
        const { loader, download } = makeLoader(state, makeCollection());
        const { driver, service } = makeService(loader);

        let settled = false;

        const promise = service
            .renderObjectImage({ type: 'test_item', direction: 90 })
            .then(result => {
                settled = true;

                return result;
            });

        // download microtasks flushed; render still queued for the raster phase
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();

        expect(download).toHaveBeenCalledWith('test_item');
        expect(settled).toBe(false);
        expect(driver.raster.size).toBe(1);

        driver.raster.flush(32);

        // settles only once the raster phase ran the job; the caller owns any lease
        const lease = await promise;

        expect(settled).toBe(true);

        lease?.release();
    });

    it('honors an explicit state zero over the room stuff-data state', async () => {
        const { loader } = makeLoader({ downloaded: true }, makeCollection());
        const { driver, service } = makeService(loader);
        const data = new LegacyDataType();
        data.setString('3');
        let renderedState: number | undefined;
        vi.spyOn(service, 'composeAndLease').mockImplementation(visualization => {
            renderedState = visualization.object?.getState(0);
            return undefined;
        });
        const pending = service.renderObjectImage({
            type: 'test_item',
            state: 0,
            objectData: data,
        });
        driver.raster.flush(32);
        await pending;
        expect(renderedState).toBe(0);
        expect(data.getLegacyString()).toBe('3');
    });

    it('unknown loader types resolve undefined when the download fails', async () => {
        const state: LoaderState = { downloaded: false };
        const { loader, download } = makeLoader(state, makeCollection());

        download.mockResolvedValue(false);

        const { service } = makeService(loader);

        await expect(
            service.renderObjectImage({ type: 'missing' }),
        ).resolves.toBeUndefined();
    });

    it('composeAndLease hands the caller a live lease and reclaims the scratch container', () => {
        const { gpu, service } = makeService();
        const reclaimed = vi.spyOn(gpu, 'reclaimTree');
        const lease = service.composeAndLease(
            makeVisualization([
                makeRecord({ offsetX: 0, offsetY: 0, relativeDepth: 1 }),
                makeRecord({ offsetX: 10, offsetY: 4, relativeDepth: 0 }),
            ]),
        );

        expect(lease).toBeDefined();
        expect(lease?.alive).toBe(true);
        // Texture.WHITE is 1x1; the second sprite's offset extends the bounds
        expect(lease?.texture.width).toBe(11);
        expect(lease?.texture.height).toBe(5);
        expect(reclaimed).toHaveBeenCalledTimes(1);
        expect(gpu.stats.leases).toBe(1);

        // caller-release path: lease returns to the arena, no double bookkeeping
        lease?.release();

        expect(lease?.alive).toBe(false);
        expect(gpu.stats.leases).toBe(0);
    });

    it('composeAndLease skips hidden/textureless records and empty results', () => {
        const { gpu, service } = makeService();

        expect(service.composeAndLease(makeVisualization([]))).toBeUndefined();
        expect(
            service.composeAndLease(
                makeVisualization([
                    makeRecord({ visible: false }),
                    makeRecord({ texture: null as unknown as Texture }),
                ]),
            ),
        ).toBeUndefined();
        expect(gpu.stats.leases).toBe(0);
    });
});
