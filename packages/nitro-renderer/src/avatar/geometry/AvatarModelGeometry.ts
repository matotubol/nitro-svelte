import type { AvatarBodyPartType, AvatarFigurePartType, AvatarGeometryType, AvatarScaleType, AvatarSetType, IAssetAvatarGeometryConfig, IAvatarCanvas, IAvatarImage } from '@nitrodevco/nitro-api';

import { AvatarCanvas } from '../structure';
import { AvatarSet } from './AvatarSet';
import { GeometryBodyPart } from './GeometryBodyPart';

type DepthEntry = readonly [number, GeometryBodyPart];

const byDepth = (a: DepthEntry, b: DepthEntry): number => (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0));

export class AvatarModelGeometry {
    private readonly _cameraZ: number;
    private readonly _avatarSet: AvatarSet;
    private readonly _geometryTypes: Map<AvatarGeometryType, Map<AvatarBodyPartType, GeometryBodyPart>> = new Map();
    private readonly _itemIdToBodyPartMap: Map<AvatarGeometryType, Map<string, GeometryBodyPart>> = new Map();
    private readonly _canvases: Map<AvatarScaleType, Map<AvatarGeometryType, IAvatarCanvas>> = new Map();

    // body part depth order depends only on static locations: cache per set/angle/geometry
    private readonly _bodyPartOrder: Map<string, AvatarBodyPartType[]> = new Map();
    private readonly _orderBefore = new Map<AvatarBodyPartType, AvatarBodyPartType>();
    private readonly _orderAfter = new Map<AvatarBodyPartType, AvatarBodyPartType>();

    constructor(config: IAssetAvatarGeometryConfig) {
        this._cameraZ = config.camera ? config.camera.z : 10;
        this._avatarSet = new AvatarSet(config.avatarSets[0]);

        if (config.canvases) for (const canvas of config.canvases) {
            if (!canvas) continue;

            const geometries = new Map<AvatarGeometryType, IAvatarCanvas>();

            if (canvas.geometries) for (const geometry of canvas.geometries) geometries.set(geometry.id, new AvatarCanvas(geometry, canvas.scale));

            this._canvases.set(canvas.scale, geometries);
        }

        if (config.types) for (const type of config.types) {
            if (!type) continue;

            const bodyParts = new Map<AvatarBodyPartType, GeometryBodyPart>();
            const itemIds = new Map<string, GeometryBodyPart>();

            if (type.bodyParts) for (const bodyPart of type.bodyParts) {
                if (!bodyPart) continue;

                const geometryBodyPart = new GeometryBodyPart(bodyPart);
                if (bodyPart.orderBefore) this._orderBefore.set(bodyPart.id, bodyPart.orderBefore);
                if (bodyPart.orderAfter) this._orderAfter.set(bodyPart.id, bodyPart.orderAfter);

                bodyParts.set(geometryBodyPart.id, geometryBodyPart);

                for (const partId of geometryBodyPart.getPartIds(undefined)) itemIds.set(partId, geometryBodyPart);
            }

            this._geometryTypes.set(type.id, bodyParts);
            this._itemIdToBodyPartMap.set(type.id, itemIds);
        }
    }

    public removeDynamicItems(avatar: IAvatarImage): void {
        for (const geometry of this._geometryTypes.values()) {
            for (const part of geometry.values()) part.removeDynamicParts(avatar);
        }
    }

    public getBodyPartIdsInAvatarSet(setType: AvatarSetType): AvatarBodyPartType[] {
        return this._avatarSet.findAvatarSet(setType)?.getBodyParts() ?? [];
    }

    public isMainAvatarSet(setType: AvatarSetType): boolean {
        return this._avatarSet.findAvatarSet(setType)?.isMain ?? false;
    }

    public getCanvas(scale: AvatarScaleType, geometryType: AvatarGeometryType): IAvatarCanvas | undefined {
        return this._canvases.get(scale)?.get(geometryType);
    }

    public getBodyPart(geometryType: AvatarGeometryType, bodyPartId: AvatarBodyPartType): GeometryBodyPart | undefined {
        return this._geometryTypes.get(geometryType)?.get(bodyPartId);
    }

    public getBodyPartOfItem(geometryType: AvatarGeometryType, itemId: string, avatar: IAvatarImage): GeometryBodyPart | undefined {
        const bodyParts = this._geometryTypes.get(geometryType);

        if (!bodyParts) return undefined;

        // legacy quirk: the static index is only consulted when the geometry type exists;
        // dynamic (effect-add) parts require the per-body-part scan
        const indexed = this._itemIdToBodyPartMap.get(geometryType)?.get(itemId);

        if (indexed) return indexed;

        for (const part of bodyParts.values()) {
            if (part.hasPart(itemId, avatar)) return part;
        }

        return undefined;
    }

    // body parts of the avatar set, nearest-to-camera first, at the given Y angle
    public getBodyPartsAtAngle(setType: AvatarSetType, angle: number, geometryType: AvatarGeometryType): AvatarBodyPartType[] {
        if (!geometryType) return [];

        const key = `${geometryType}:${setType}:${angle}`;

        let order = this._bodyPartOrder.get(key);

        if (!order) {
            const bodyParts = this._geometryTypes.get(geometryType);
            const entries: DepthEntry[] = [];

            if (bodyParts) for (const partId of this.getBodyPartIdsInAvatarSet(setType)) {
                const part = partId ? bodyParts.get(partId) : undefined;

                if (part) entries.push([part.depthAtAngle(angle, this._cameraZ), part]);
            }

            order = entries.sort(byDepth).map(entry => entry[1].id);
            // AS3 applies explicit ordering after the camera-depth sort, at every angle.
            for (const [rules, offset] of [[this._orderBefore, 0], [this._orderAfter, 1]] as const) {
                for (const [id, relativeTo] of rules) {
                    const index = order.indexOf(id);
                    if (index === -1) continue;
                    order.splice(index, 1);
                    const relativeIndex = order.indexOf(relativeTo);
                    if (relativeIndex !== -1) order.splice(relativeIndex + offset, 0, id);
                }
            }

            this._bodyPartOrder.set(key, order);
        }

        return [...order];
    }

    public getParts(geometryType: AvatarGeometryType, bodyPartId: AvatarBodyPartType, direction: number, _activeParts: string[], avatar: IAvatarImage): AvatarFigurePartType[] {
        const part = this._geometryTypes.get(geometryType)?.get(bodyPartId);

        // legacy quirk: the raw direction (0..7) is used as the rotation angle in DEGREES
        // here, unlike getBodyPartsAtAngle which receives a real 45-degree-step angle
        return part ? part.getPartsAtAngle(direction, this._cameraZ, avatar) : [];
    }
}
