import type { IRoomObject, IRoomObjectController, RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

import type { DynamicAssetCollection } from '../adapters/DynamicTextureRegistry';
import type { ObjectNode } from '../scene/ObjectNode';
import type { RoomObjectHandle } from './RoomObjectHandle';

export type RoomObjectEntry = {
    object: IRoomObjectController;
    node: ObjectNode;
    category: RoomObjectCategoryEnum;
    // shim behind the visualization's `asset`; torn down when the visualization goes
    assetShim: DynamicAssetCollection | null;
    handle: RoomObjectHandle;
};

// Per-category id maps + one insertion-ordered map (instanceId) that fixes the
// visuals iteration order — the depth tie-break order counter depends on it.
export class RoomObjectRegistry {
    // Weak keys retain category for final hover-out events without retaining objects.
    private _objectCategories = new WeakMap<IRoomObject, RoomObjectCategoryEnum>();
    private _byInstance = new Map<number, RoomObjectEntry>();
    private _byCategory = new Map<RoomObjectCategoryEnum, Map<number, RoomObjectEntry>>();

    public get size(): number {
        return this._byInstance.size;
    }

    public add(entry: RoomObjectEntry): void {
        this._objectCategories.set(entry.object, entry.category);
        this._byInstance.set(entry.object.instanceId, entry);
        this.categoryMap(entry.category).set(entry.object.id, entry);
    }

    public get(category: RoomObjectCategoryEnum, objectId: number): RoomObjectEntry | undefined {
        return this._byCategory.get(category)?.get(objectId);
    }

    public categoryForObject(object: IRoomObject): RoomObjectCategoryEnum | undefined {
        return this._objectCategories.get(object);
    }

    public getByInstanceId(instanceId: number): RoomObjectEntry | undefined {
        return this._byInstance.get(instanceId);
    }

    // detaches only; the caller owns teardown of object/node/shim
    public remove(category: RoomObjectCategoryEnum, objectId: number): RoomObjectEntry | undefined {
        const entry = this._byCategory.get(category)?.get(objectId);

        if (!entry) return undefined;

        this._byCategory.get(category)?.delete(objectId);
        this._byInstance.delete(entry.object.instanceId);

        return entry;
    }

    public all(): IterableIterator<RoomObjectEntry> {
        return this._byInstance.values();
    }

    public category(category: RoomObjectCategoryEnum): IterableIterator<RoomObjectEntry> {
        return this.categoryMap(category).values();
    }

    // drains in insertion order; the caller disposes each drained entry
    public drain(): RoomObjectEntry[] {
        const entries = [...this._byInstance.values()];

        this._byInstance.clear();
        this._byCategory.clear();

        return entries;
    }

    private categoryMap(category: RoomObjectCategoryEnum): Map<number, RoomObjectEntry> {
        let map = this._byCategory.get(category);

        if (!map) {
            map = new Map();

            this._byCategory.set(category, map);
        }

        return map;
    }
}
