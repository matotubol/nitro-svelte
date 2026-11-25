import type {
    IEffectMapLibrary,
    IFigureData,
    IFigureMapLibrary,
} from '@nitrodevco/nitro-api';
import { NitroLogger } from '@nitrodevco/nitro-api';
import {
    GetAssetManager,
    GetAvatarRenderManager,
    GetNitroStage,
    GetRoomContentLoader,
    RoomContentLoader,
    setRendererConfig,
} from '@nitrodevco/nitro-renderer';

import { config } from '#base/runtime/config/config.state.svelte';
import { figureData as figureCatalogue } from '#base/runtime/assets/figureData.state.svelte';
import type { FurniDataState } from '#base/runtime/assets/furniData.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

/*
 * The boot steps as plain, awaitable functions; the boot controller awaits
 * the critical ones and streams the rest. Each step publishes into its state
 * singleton and flips that domain's readiness flag.
 */

const fetchJson = async <T>(
    url: string,
    label: string,
    signal?: AbortSignal,
): Promise<T> => {
    const response = await fetch(url, { signal });

    if (!response.ok) throw new Error(`Invalid ${label} url (${response.status})`);

    return await (response.json() as Promise<T>);
};

export const loadCompressedJson = async (url: string): Promise<unknown> => {
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });

    if (!response.ok) {
        throw new Error(`Could not load ${url} (${response.status})`);
    }

    const bytes = new Uint8Array(await response.arrayBuffer());

    // Vite sends .gz assets with Content-Encoding, while some static hosts serve
    // the original bytes. Decompress only when gzip is still present in the body.
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
        return JSON.parse(new TextDecoder().decode(bytes));
    }

    const stream = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'));

    return await new Response(stream).json();
};

/*
 * Fetches and merges the config JSON(s), overlays window.NitroConfig and URL
 * query params, then publishes to BOTH consumers: the renderer (through its
 * setRendererConfig sink) and config (reactive UI).
 */
export const loadConfig = async (): Promise<void> => {
    if (!window.NitroConfig) throw new Error('NitroConfig is not defined!');

    const configUrl = window.NitroConfig['nitro.config.url'];
    const urls: string[] = Array.isArray(configUrl) ? [...configUrl] : [configUrl];

    let data: Record<string, unknown> = {};

    for (const url of urls) {
        try {
            data = {
                ...data,
                ...(await fetchJson<Record<string, unknown>>(url, 'config')),
            };
        } catch (err) {
            NitroLogger.error(`Trouble loading the configuration using: ${url}`, err);
        }
    }

    const merged: Record<string, unknown> = { ...data, ...window.NitroConfig };
    const urlParams = new URLSearchParams(window.location.search);

    urlParams.forEach((value, key) => (merged[key] = value));

    setRendererConfig(merged);

    config.set(merged);

    const level = (key: string, fallback: boolean): boolean => {
        const value = merged[key];

        return value === undefined ? fallback : value === true || value === 'true';
    };

    NitroLogger.LOG_ERROR = level('logger.error', true);
    NitroLogger.LOG_WARN = level('logger.warn', true);
    NitroLogger.LOG_DEBUG = level('logger.debug', false);
    NitroLogger.LOG_EVENTS = level('logger.events', false);
    NitroLogger.LOG_PACKETS = level('logger.packets', false);
};

export const loadLocalization = async (): Promise<void> => {
    const urls = config.getStringList('gamedata.urls.externalTexts');

    if (!urls)
        throw new Error("Missing 'gamedata.urls.externalTexts' — check the config");

    let data: Record<string, string> = {};

    for (const url of urls) {
        try {
            data = {
                ...data,
                ...(await fetchJson<Record<string, string>>(url, 'localization')),
            };
        } catch (err) {
            NitroLogger.error(err);
        }
    }

    // resolve ${key} references between entries
    const resolved = { ...data };
    const getValue = (key: string) => resolved[key] ?? `\${${key}}`;

    for (const key of Object.keys(resolved)) {
        if (key === '') {
            delete resolved[key];
            continue;
        }

        if (typeof resolved[key] === 'string')
            resolved[key] = resolved[key].replace(
                /\$\{([^}]+)\}/g,
                (_: string, refKey: string) => getValue(refKey),
            );
    }

    i18n.merge(resolved);
    i18n.isReady = true;
};

export const loadFurnitureData = async (): Promise<void> => {
    const furnidataUrl = config.getString('furnituredata.url');

    // a silent return here would park every furniture packet in pendingFurniture
    // forever — furniData.isReady could never flip
    if (!furnidataUrl)
        throw new Error("Missing 'furnituredata.url' — check the config");

    const data = await fetchJson<{
        roomitemtypes: { furnitype: Parameters<FurniDataState['parseFloorItems']>[0] };
        wallitemtypes: { furnitype: Parameters<FurniDataState['parseWallItems']>[0] };
    }>(furnidataUrl, 'furnidata');

    furniData.parseFloorItems(data.roomitemtypes.furnitype);
    furniData.parseWallItems(data.wallitemtypes.furnitype);

    const floorItems = Object.values(furniData.floorItems);
    const wallItems = Object.values(furniData.wallItems);

    i18n.addFurnitureTexts(floorItems);
    i18n.addFurnitureTexts(wallItems);
    GetRoomContentLoader().processFurnitureData(floorItems);
    GetRoomContentLoader().processFurnitureData(wallItems);

    furniData.isReady = true;
};

export const loadProductData = async (): Promise<void> => {
    const productdataUrl = config.getString('productdata.url');

    if (!productdataUrl)
        throw new Error("Missing 'productdata.url' — check the config");

    const data = await fetchJson<{
        productdata: { product: Parameters<FurniDataState['parseProductData']>[0] };
    }>(productdataUrl, 'productdata');

    furniData.parseProductData(data.productdata.product);
    furniData.productReady = true;
};

export const loadAvatarAssets = async (signal?: AbortSignal): Promise<boolean> => {
    const genericAssetUrl = config.getString('asset.urls.generic');
    const figureMapUrl = config.getString('figuremap.url');
    const effectMapUrl = config.getString('effectmap.url');
    const avatarAssetUrl = config.getString('asset.urls.avatar');
    const effectAssetUrl = config.getString('asset.urls.effect');
    const figureDataUrl = config.getString('figuredata.url');

    if (
        !genericAssetUrl ||
        !figureMapUrl ||
        !effectMapUrl ||
        !figureDataUrl ||
        !avatarAssetUrl ||
        !effectAssetUrl
    )
        return false;

    const manager = GetAvatarRenderManager();

    manager.init();

    const [figureMap, effectMap, figureData, additionsReady] = await Promise.all([
        fetchJson<{ libraries: IFigureMapLibrary[] }>(
            figureMapUrl,
            'figuremap',
            signal,
        ),
        fetchJson<{ effects: IEffectMapLibrary[] }>(effectMapUrl, 'effectmap', signal),
        fetchJson<IFigureData>(figureDataUrl, 'figuredata', signal),
        GetAssetManager().downloadAsset(
            genericAssetUrl.replace('%libname%', 'avatar_additions'),
        ),
    ]);

    if (signal?.aborted || !additionsReady) return false;

    // Figure data must exist before either map can release queued avatar requests.
    manager.structure.injectFigureData(figureData);
    figureCatalogue.setData(figureData);
    manager.processFigureMap(figureMap.libraries, avatarAssetUrl);
    manager.processEffectMap(effectMap.effects, effectAssetUrl);

    return manager.isReady;
};

/*
 * Boots the stage core and downloads the base room content. Config must be
 * loaded first — stage init reads renderer.debug.hud / fps.limit from the
 * config loadConfig handed the renderer.
 */
export const initEngine = async (
    width: number,
    height: number,
    resolution: number,
): Promise<void> => {
    await GetNitroStage().init({
        width,
        height,
        autoDensity: false,
        resolution,
        backgroundAlpha: 0,
        // LOAD-BEARING, and there is no lint rule or test that can see it — this
        // comment records the renderer constraint; keep it with the option.
        // nitro-renderer's AtlasArena composes an avatar frame into a sub-rect of a
        // shared 2048x2048 page, and pixel snapping rounds against the global
        // uniform's uResolution, which is the PAGE size while the projection spans
        // only the ~90px slot. `true` would snap every avatar part to a ~22x-too-
        // coarse grid: blurred and offset parts, no error, no failing gate.
        roundPixels: false,
        preference: 'webgpu',
        preserveDrawingBuffer: false,
        webgl: {
            multiView: true,
        },
    });

    const loader = GetRoomContentLoader();

    await loader.init();

    /*
     * The engine never re-requests these after boot (they are pinned against
     * eviction for the same reason), and every room silently degrades without
     * them — a cursor that renders as a placeholder box, wall items dropped for
     * good. Failing boot with a visible error beats that.
     */
    const baseContent = [
        RoomContentLoader.ROOM_CONTENT,
        RoomContentLoader.TILE_CURSOR,
        RoomContentLoader.SELECTION_ARROW,
        RoomContentLoader.PLACE_HOLDER,
        RoomContentLoader.PLACE_HOLDER_WALL,
        RoomContentLoader.PLACE_HOLDER_PET,
    ];

    for (const type of baseContent) {
        if (!(await loader.downloadAssetAsync(type)))
            throw new Error(`Base room content '${type}' failed to download`);
    }
};
