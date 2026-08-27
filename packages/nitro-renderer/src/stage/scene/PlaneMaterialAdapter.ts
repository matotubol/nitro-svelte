import type {
    IAssetPlaneVisualizationLayer,
    IAssetRoomVisualizationData,
    IGraphicAssetCollection,
    IMaskEntry,
    RoomGeometryScaleType,
} from '@nitrodevco/nitro-api';
import { Vector3d } from '@nitrodevco/nitro-api';
import { Texture } from 'pixi.js';

import { GetAssetManager } from '#renderer/assets';

import { PlaneMaskManager } from '../../room/object/visualization/room/mask/PlaneMaskManager';
import type { PlaneVec3 } from './PlaneNode';
import { PLANE_TYPE, type PlaneType } from './PlaneNode';

export type PlaneMaterial = { texture: Texture; color: number };

type PlaneDataType = keyof IAssetRoomVisualizationData;

const DATA_TYPE_BY_PLANE: Record<number, PlaneDataType> = {
    [PLANE_TYPE.FLOOR]: 'floorData',
    [PLANE_TYPE.WALL]: 'wallData',
    [PLANE_TYPE.LANDSCAPE]: 'landscapeData',
};

// mask manager is module-level: parseMasks writes converted assets into the shared
// 'room' collection once, not per room entry
let maskManager: PlaneMaskManager | null = null;
let maskCollection: IGraphicAssetCollection | null = null;

// Typed accessor over the 'room' collection roomVisualization JSON. Caches resolved
// materials so plane rebuilds never deep-walk the JSON (RoomPlane did per raster).
export class PlaneMaterialAdapter {
    private _materials = new Map<string, PlaneMaterial>();

    public getMaterial(
        planeId: string,
        planeType: PlaneType,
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
            scale as RoomGeometryScaleType,
            new Vector3d(normal.x, normal.y, normal.z),
            posX,
            posY,
        );
    }
}
