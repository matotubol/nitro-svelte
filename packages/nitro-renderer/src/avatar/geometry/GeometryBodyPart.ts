import type { AvatarBodyPartType, AvatarFigurePartType, IAssetAvatarBodyPart, IAssetAvatarBodyPartItem, IAvatarImage } from '@nitrodevco/nitro-api';

import { GeometryItem } from './GeometryItem';
import { Node3D } from './Node3D';

type DepthEntry = readonly [number, GeometryItem];

// stable ascending sort by depth; ties keep insertion order (static before dynamic)
const byDepth = (a: DepthEntry, b: DepthEntry): number => (a[0] < b[0] ? -1 : (a[0] > b[0] ? 1 : 0));

export class GeometryBodyPart extends Node3D {
    private readonly _id: AvatarBodyPartType;
    private readonly _radius: number;
    private readonly _parts: Map<string, GeometryItem> = new Map();
    private readonly _dynamicParts: Map<IAvatarImage, Record<string, GeometryItem>> = new Map();

    // static parts never change, so their per-angle depth pairs and the resulting
    // order are computed once per angle; dynamic (effect-add) parts merge on demand
    private readonly _staticDepths: Map<number, DepthEntry[]> = new Map();
    private readonly _staticOrder: Map<number, AvatarFigurePartType[]> = new Map();

    constructor(part: IAssetAvatarBodyPart) {
        super(part.x ?? 0, part.y ?? 0, part.z ?? 0);

        this._id = part.id;
        this._radius = part.radius ?? 0;

        if (part.items) for (const item of part.items) {
            if (!item) continue;

            const geometryItem = new GeometryItem(item);

            this._parts.set(geometryItem.id, geometryItem);
        }
    }

    public getDynamicParts(avatar: IAvatarImage): GeometryItem[] {
        const existing = this._dynamicParts.get(avatar);

        return existing ? Object.values(existing) : [];
    }

    public getPartIds(avatar: IAvatarImage | undefined): string[] {
        const ids = [...this._parts.keys()];

        if (avatar) {
            const existing = this._dynamicParts.get(avatar);

            if (existing) ids.push(...Object.keys(existing));
        }

        return ids;
    }

    public removeDynamicParts(avatar: IAvatarImage): boolean {
        this._dynamicParts.delete(avatar);

        return true;
    }

    public addPart(item: IAssetAvatarBodyPartItem, avatar: IAvatarImage): boolean {
        if (this.hasPart(item.id, avatar)) return false;

        let existing = this._dynamicParts.get(avatar);

        if (!existing) {
            existing = {};

            this._dynamicParts.set(avatar, existing);
        }

        existing[item.id] = new GeometryItem(item, true);

        return true;
    }

    public hasPart(itemId: string, avatar: IAvatarImage): boolean {
        return this._parts.has(itemId) || !!this._dynamicParts.get(avatar)?.[itemId];
    }

    // figure part types of this body part, nearest-to-camera first, at the given Y angle
    public getPartsAtAngle(angle: number, cameraZ: number, avatar: IAvatarImage): AvatarFigurePartType[] {
        const dynamicParts = this._dynamicParts.get(avatar);

        if (!dynamicParts) {
            let order = this._staticOrder.get(angle);

            if (!order) {
                order = [...this.staticDepths(angle, cameraZ)].sort(byDepth).map(entry => entry[1].id);

                this._staticOrder.set(angle, order);
            }

            return [...order];
        }

        const entries = [...this.staticDepths(angle, cameraZ)];

        for (const key in dynamicParts) {
            const item = dynamicParts[key];

            if (item) entries.push([item.depthAtAngle(angle, cameraZ), item]);
        }

        return entries.sort(byDepth).map(entry => entry[1].id);
    }

    public depthAtAngle(angle: number, cameraZ: number): number {
        const z = this.rotatedZ(angle);

        return Math.min(Math.abs(((cameraZ - z) - this._radius)), Math.abs(((cameraZ - z) + this._radius)));
    }

    private staticDepths(angle: number, cameraZ: number): DepthEntry[] {
        let entries = this._staticDepths.get(angle);

        if (!entries) {
            entries = [];

            for (const part of this._parts.values()) entries.push([part.depthAtAngle(angle, cameraZ), part]);

            this._staticDepths.set(angle, entries);
        }

        return entries;
    }

    public get id(): AvatarBodyPartType {
        return this._id;
    }

    public get radius(): number {
        return this._radius;
    }
}
