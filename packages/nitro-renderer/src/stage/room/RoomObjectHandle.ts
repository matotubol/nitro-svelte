import type {
    IRoomObjectController,
    IRoomObjectModel,
    IRoomObjectUpdateMessage,
    IVector3D,
    RoomObjectCategoryEnum,
} from '@nitrodevco/nitro-api';
import {
    NitroLogger,
    RoomObjectSpriteTypeEnum,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';

import { GetAvatarHitmasks } from '../interaction/AvatarHitmask';
import type { ObjectNode } from '../scene/ObjectNode';

// the only model keys a host legitimately writes (select/place/validation policy)
const WRITABLE_KEYS: ReadonlySet<RoomObjectVariableEnum> = new Set([
    RoomObjectVariableEnum.FurnitureAlphaMultiplier,
    RoomObjectVariableEnum.FurnitureInvisibleLayer,
    RoomObjectVariableEnum.FurnitureExtras,
    RoomObjectVariableEnum.FigurePosture,
    RoomObjectVariableEnum.ObjectHighlight,
]);

export type RoomObjectHandleDeps = {
    // world-space screen coords -> canvas coords (camera offset lives in the scene)
    toCanvas: (x: number, y: number) => { x: number; y: number };
};

export type ScreenBounds = { x: number; y: number; width: number; height: number };

// Public per-object handle: typed model reads, whitelisted writes, DTO escape hatch,
// screen queries off the retained node. Hosts never touch RoomObject directly.
export class RoomObjectHandle {
    private _object: IRoomObjectController;
    private _node: ObjectNode;
    private _category: RoomObjectCategoryEnum;
    private _deps: RoomObjectHandleDeps;

    constructor(
        object: IRoomObjectController,
        node: ObjectNode,
        category: RoomObjectCategoryEnum,
        deps: RoomObjectHandleDeps,
    ) {
        this._object = object;
        this._node = node;
        this._category = category;
        this._deps = deps;
    }

    public get id(): number {
        return this._object.id;
    }

    public get instanceId(): number {
        return this._object.instanceId;
    }

    public get category(): RoomObjectCategoryEnum {
        return this._category;
    }

    public get type(): string {
        return this._object.type;
    }

    public get isReady(): boolean {
        return this._object.isReady;
    }

    /** Undefined when the model has no entry for the key — most furni set only a few. */
    public getModelValue<T>(key: RoomObjectVariableEnum): T | undefined {
        return this._object.model.getValue<T>(key);
    }

    // read surface for data-type replay (IObjectData.initializeFromRoomObjectModel);
    // writes go through setModelValue's whitelist
    public get model(): IRoomObjectModel {
        return this._object.model;
    }

    public setModelValue<T>(key: RoomObjectVariableEnum, value: T): void {
        if (!WRITABLE_KEYS.has(key)) {
            NitroLogger.warn(
                `RoomObjectHandle: model key "${key}" is not writable from outside the stage`,
            );

            return;
        }

        this._object.model.setValue(key, value);
    }

    public get location(): IVector3D {
        return this._object.getLocation();
    }

    public get direction(): IVector3D {
        return this._object.getDirection();
    }

    // build-mode ghost moves: direct writes bypass logic animations, like legacy react
    public setLocation(location: IVector3D): void {
        this._object.setLocation(location);
    }

    public setDirection(direction: IVector3D): void {
        this._object.setDirection(direction);
    }

    public get state(): number {
        return this._object.getState(0);
    }

    // escape hatch: message DTOs stay public API
    public apply(message: IRoomObjectUpdateMessage): void {
        this._object.processUpdateMessage(message);
    }

    // canvas-space anchor point of the object's tile position
    public screenLocation(): { x: number; y: number } {
        return this._deps.toCanvas(this._node.screenX, this._node.screenY);
    }

    /** Body only, excluding the pose canvas padding, shadow, signs and selection marker. */
    public avatarScreenBounds(): ScreenBounds | undefined {
        for (let slot = 0; slot < this._node.visibleCount; slot++) {
            const sprite = this._node.hitRecord(slot);
            if (
                !sprite ||
                (sprite.spriteType !== RoomObjectSpriteTypeEnum.Avatar &&
                    sprite.spriteType !== RoomObjectSpriteTypeEnum.AvatarOwn)
            )
                continue;
            const body = GetAvatarHitmasks().bounds(sprite.texture);
            if (!body) return undefined;
            const x = sprite.offsetX + (sprite.flipH ? -body.x - body.width : body.x);
            const y = sprite.offsetY + (sprite.flipV ? -body.y - body.height : body.y);
            const point = this._deps.toCanvas(
                this._node.screenX + x,
                this._node.screenY + y,
            );
            return { x: point.x, y: point.y, width: body.width, height: body.height };
        }
        return undefined;
    }

    // canvas-space AABB of the visualization's current sprites
    public screenBounds(): ScreenBounds | undefined {
        const visualization = this._object.visualization;

        if (!visualization) return undefined;

        const rectangle = visualization.getBoundingRectangle();
        const point = this._deps.toCanvas(
            this._node.screenX + rectangle.x,
            this._node.screenY + rectangle.y,
        );

        return {
            x: point.x,
            y: point.y,
            width: rectangle.width,
            height: rectangle.height,
        };
    }
}
