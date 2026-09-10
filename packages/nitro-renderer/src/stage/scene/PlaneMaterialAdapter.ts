import type {
    IAssetPlaneVisualizationLayer,
    IAssetRoomVisualizationData,
    IGraphicAssetCollection,
    IMaskEntry,
} from '@nitrodevco/nitro-api';
import { Vector3d } from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';

import { GetAssetManager } from '#renderer/assets';

import { PlaneKind } from '../../room/object/PlaneKind';
import { PlaneMaskManager } from '../../room/object/visualization/room/mask/PlaneMaskManager';
import type { PlaneVec3 } from './PlaneNode';

export type PlaneMaterial = { texture: Texture; color: number };
export type LandscapeLayer = {
    columns: Texture[][];
    color: number;
    bottom: boolean;
    items?: {
        texture: Texture;
        x: number;
        y: number;
        speedX: number;
        speedY: number;
    }[];
};

type PlaneDataType = keyof IAssetRoomVisualizationData;

const DATA_TYPE_BY_PLANE: Record<number, PlaneDataType> = {
    [PlaneKind.FLOOR]: 'floorData',
    [PlaneKind.WALL]: 'wallData',
    [PlaneKind.LANDSCAPE]: 'landscapeData',
};

// mask manager is module-level: parseMasks writes converted assets into the shared
// 'room' collection once, not per room entry
let maskManager: PlaneMaskManager | null = null;
let maskCollection: IGraphicAssetCollection | null = null;

// Typed accessor over the 'room' collection roomVisualization JSON. Caches resolved
// materials so plane rebuilds never deep-walk the JSON (RoomPlane did per raster).
export class PlaneMaterialAdapter {
    private _materials = new Map<string, PlaneMaterial>();
    private _animated = new WeakMap<IGraphicAssetCollection, Map<string, boolean>>();

    public isLandscapeAnimated(planeId: string, scale: number): boolean {
        const collection = GetAssetManager().getCollection('room');
        if (!collection) return false;
        let cache = this._animated.get(collection);
        if (!cache) this._animated.set(collection, (cache = new Map()));
        const key = `${planeId}:${scale}`;
        const cached = cache.get(key);
        if (cached !== undefined) return cached;
        const planes = collection.data.roomVisualization?.landscapeData?.planes;
        const plane =
            planes?.find(entry => entry.id === planeId) ??
            planes?.find(entry => entry.id === 'default');
        const animated =
            plane?.animatedVisualization
                ?.find(entry => entry.size === scale)
                ?.allLayers?.some(
                    layer =>
                        'items' in layer &&
                        layer.items?.some(item => !!item.speedX || !!item.speedY),
                ) ?? false;
        cache.set(key, animated);
        return animated;
    }

    /** Resolve the material -> matrix -> column -> texture chain used by landscapes.
     * Borrowed asset frames are drawn by the existing plane raster job, never copied.
     */
    public getLandscapeLayers(
        planeId: string,
        scale: number,
        normalX: number,
    ): LandscapeLayer[] {
        const manager = GetAssetManager();
        const data =
            manager.getCollection('room')?.data.roomVisualization?.landscapeData;
        const plane =
            data?.planes?.find(entry => entry.id === planeId) ??
            data?.planes?.find(entry => entry.id === 'default');
        const visualization = plane?.animatedVisualization?.find(
            entry => entry.size === scale,
        );
        const matches = (entry: { normalMinX?: number; normalMaxX?: number }) =>
            (entry.normalMinX === undefined || normalX >= entry.normalMinX) &&
            (entry.normalMaxX === undefined || normalX <= entry.normalMaxX);
        return (visualization?.allLayers ?? []).flatMap(
            (layer, layerIndex): LandscapeLayer[] => {
                if ('items' in layer) {
                    // Keep random origins stable across raster jobs; time supplies motion.
                    const percent = (value?: string) =>
                        value?.endsWith('%') ? parseFloat(value) / 100 : 0;
                    const items = (layer.items ?? []).flatMap((item, index) => {
                        const texture = item.assetId
                            ? manager.getAsset(item.assetId)?.texture
                            : undefined;
                        if (!texture) return [];
                        let seed = ((item.id ?? index) + layerIndex * 7613) >>> 0;
                        seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
                        seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
                        const randomX =
                            ((Math.imul(seed + 1, 1664525) + 1013904223) >>> 0) /
                            4294967296;
                        const randomY =
                            ((Math.imul(seed + 1, 1103515245) + 12345) >>> 0) /
                            4294967296;
                        return [
                            {
                                texture,
                                x: percent(item.x) + randomX * percent(item.randomX),
                                y: percent(item.y) + randomY * percent(item.randomY),
                                speedX: item.speedX ?? 0,
                                speedY: item.speedY ?? 0,
                            },
                        ];
                    });
                    return [{ columns: [], color: 0xffffff, bottom: false, items }];
                }
                if (!('materialId' in layer)) return [];
                const material = data?.materials?.find(
                    entry => entry.id === layer.materialId,
                );
                const matrix = material?.matrices?.find(matches);
                const columns = (matrix?.columns ?? [])
                    .map(column =>
                        (column.cells ?? []).flatMap(cell => {
                            const bitmap = data?.textures
                                ?.find(entry => entry.id === cell.textureId)
                                ?.bitmaps?.find(matches);
                            const texture = bitmap?.assetName
                                ? manager.getAsset(bitmap.assetName)?.texture
                                : undefined;
                            return texture ? [texture] : [];
                        }),
                    )
                    .filter(column => column.length);
                return columns.length
                    ? [
                          {
                              columns,
                              color: layer.color ?? 0xffffff,
                              bottom:
                                  layer.align === 'bottom' ||
                                  matrix?.align === 'bottom',
                          },
                      ]
                    : [];
            },
        );
    }

    public getMaterial(
        planeId: string,
        planeType: PlaneKind,
        scale: number,
    ): PlaneMaterial {
        const dataType = DATA_TYPE_BY_PLANE[planeType] ?? 'wallData';
        const key = `${dataType}:${planeId}:${scale}`;
        const cached = this._materials.get(key);

        if (cached) return cached;

        const material = this.resolveMaterial(planeId, dataType, scale);

        // no 'room' collection yet: serve the white fallback UNCACHED so late assets heal
        if (GetAssetManager().getCollection('room')) this._materials.set(key, material);

        return material;
    }

    // port of RoomPlane.getTextureAndColorForPlane
    private resolveMaterial(
        planeId: string,
        dataType: PlaneDataType,
        scale: number,
    ): PlaneMaterial {
        const collection = GetAssetManager().getCollection('room');
        const visualizationData = collection?.data?.roomVisualization?.[dataType];

        // maskData lives on the same JSON; sibling key types make the union awkward
        const planeData = visualizationData as
            | {
                  planes?: {
                      id?: string;
                      visualizations?: unknown;
                      animatedVisualization?: unknown;
                  }[];
                  textures?: { id?: string; bitmaps?: { assetName?: string }[] }[];
              }
            | undefined;

        let plane = planeData?.planes?.find(p => p.id === planeId);

        if (!plane) plane = planeData?.planes?.find(p => p.id === 'default');

        const visualizations = (
            dataType === 'landscapeData'
                ? plane?.animatedVisualization
                : plane?.visualizations
        ) as
            | { size?: number; allLayers?: IAssetPlaneVisualizationLayer[] }[]
            | undefined;
        const visualization = visualizations?.find(v => v.size === scale) ?? null;
        const layer = visualization?.allLayers?.[0];
        const materialId = layer?.materialId;
        const color = layer?.color ?? 0xffffff;
        const assetName =
            planeData?.textures?.find(t => t.id === materialId)?.bitmaps?.[0]
                ?.assetName ?? '';
        const texture = GetAssetManager().getAsset(assetName)?.texture ?? Texture.WHITE;

        return { texture, color };
    }

    // bitmap mask asset lookup (door/window holes); lazily builds the shared mask manager
    public getMaskEntry(
        type: string,
        scale: number,
        normal: PlaneVec3,
        posX: number,
        posY: number,
    ): IMaskEntry | undefined {
        const collection = GetAssetManager().getCollection('room');

        if (!collection) return undefined;

        if (!maskManager || maskCollection !== collection) {
            maskManager = new PlaneMaskManager();
            maskCollection = collection;

            const maskData = collection.data?.roomVisualization?.maskData;

            if (maskData) maskManager.initialize(maskData);

            maskManager.initializeAssetCollection(collection);
        }

        return maskManager.getMaskEntry(
            type,
            scale,
            new Vector3d(normal.x, normal.y, normal.z),
            posX,
            posY,
        );
    }
}
