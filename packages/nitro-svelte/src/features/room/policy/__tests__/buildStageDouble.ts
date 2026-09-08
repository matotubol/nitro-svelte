import type {
    IRoomObjectUpdateMessage,
    IVector3D,
    RoomObjectTileMouseEvent,
    RoomObjectWallMouseEvent,
} from '@nitrodevco/nitro-api';
import { RoomObjectCategoryEnum, Vector3d } from '@nitrodevco/nitro-api';
import type {
    PlacementOrigin,
    RoomObjectHandle,
    RoomStage,
} from '@nitrodevco/nitro-renderer';

import type { RoomFrameEmitter, RoomPolicyCanvas } from '../RoomPolicy';
import { CountingBus } from './FakeRoomStage';

/*
 * A RoomStage stand-in for build mode. FakeRoomStage models the read side the pointer
 * and cursor policies need; build mode also writes, so this double records those calls
 * and lets a test decide what the renderer's placement surface answers.
 */

export type StageCall = { kind: string; args: unknown[] };

export class FakeHandle {
    location: IVector3D = new Vector3d();
    direction: IVector3D = new Vector3d();
    readonly applied: IRoomObjectUpdateMessage[] = [];
    readonly values = new Map<string, unknown>();

    /** the raw IRoomObjectModel escape hatch, used to replay stuff data into a snapshot */
    readonly model = {
        getValue: <T>(key: string): T => this.values.get(key) as T,
        setValue: <T>(key: string, value: T): void => {
            this.values.set(key, value);
        },
    };

    constructor(
        readonly id: number,
        readonly category: RoomObjectCategoryEnum,
        readonly type: string,
        private readonly calls: StageCall[],
    ) {}

    getModelValue<T>(key: string): T {
        return this.values.get(key) as T;
    }

    setModelValue<T>(key: string, value: T): void {
        this.calls.push({ kind: 'setModelValue', args: [key, value] });
        this.values.set(key, value);
    }

    setLocation(location: IVector3D): void {
        // copied: the policy reuses vectors between samples
        this.location = new Vector3d(location.x, location.y, location.z);
        this.calls.push({ kind: 'setLocation', args: [this.location] });
    }

    setDirection(direction: IVector3D): void {
        this.direction = new Vector3d(direction.x, direction.y, direction.z);
        this.calls.push({ kind: 'setDirection', args: [this.direction] });
    }

    apply(message: IRoomObjectUpdateMessage): void {
        this.applied.push(message);
    }

    get alpha(): number | undefined {
        return this.values.get('furniture_alpha_multiplier') as number | undefined;
    }
}

/** What the renderer's placement surface (R1) answers for this test. */
export type PlacementRules = {
    /** tiles a floor ghost is allowed to land on; every tile by default */
    floorTile?: (x: number, y: number) => boolean;
    wall?: boolean;
    unitTile?: (x: number, y: number) => boolean;
    /** the next legal facing, or undefined when the object cannot turn */
    nextDirection?: number | undefined;
    initialDirection?: number | undefined;
};

export class FakeBuildStage {
    readonly calls: StageCall[] = [];
    readonly frames = new CountingBus();
    readonly canvas: RoomPolicyCanvas = { style: { cursor: 'auto' } };
    readonly emitted: { name: string; payload: unknown }[] = [];
    /** one entry per objects.get — a policy retaining a handle leaves this flat */
    readonly lookups: { category: RoomObjectCategoryEnum; objectId: number }[] = [];
    readonly pointer = {
        isDragBlocked: (): boolean => false,
        isDragStartBlocked: (): boolean => false,
    };

    /** the gate the picker had before the policy touched it */
    readonly originalDragStartGate = this.pointer.isDragStartBlocked;

    placement: PlacementRules = {};

    private readonly roomBus = new CountingBus();
    private readonly handles = new Map<string, FakeHandle>();

    readonly events = {
        on: (name: string, cb: (payload: never) => void): (() => void) =>
            this.roomBus.on(name, cb),
        emit: (name: string, payload: unknown): void => {
            this.emitted.push({ name, payload });

            this.roomBus.emit(name, payload);
        },
    };

    readonly objects = {
        get: (
            category: RoomObjectCategoryEnum,
            objectId: number,
        ): RoomObjectHandle | undefined => {
            this.lookups.push({ category, objectId });

            return this.handles.get(`${category}:${objectId}`) as unknown as
                RoomObjectHandle | undefined;
        },
        categoryForObject: (): RoomObjectCategoryEnum => RoomObjectCategoryEnum.Minimum,
    };

    readonly wallProtocol = {
        serializeLocation: (x: number, y: number, z: number, angle: number): string =>
            `${x},${y},${z},${angle}`,
    };

    // ---- the renderer's placement surface, answered from `placement`.
    // trunc(n + 0.5) mirrors SurfaceResolver.snapToTile: the tile the pointer is
    // NEAREST, not the one it is inside. Kept bug-for-bug with the flash client. ----

    moveFloorItemTo(
        objectId: number,
        category: RoomObjectCategoryEnum,
        event: RoomObjectTileMouseEvent,
        origin: PlacementOrigin,
    ): boolean {
        const x = Math.trunc(event.tileX + 0.5);
        const y = Math.trunc(event.tileY + 0.5);

        this.calls.push({ kind: 'moveFloorItemTo', args: [objectId, x, y] });

        if (!(this.placement.floorTile?.(x, y) ?? true)) return false;

        const handle = this.peek(objectId, category);

        if (!handle) return false;

        handle.setLocation(new Vector3d(x, y, 0));
        handle.setDirection(origin.direction);

        return true;
    }

    moveWallItemTo(objectId: number, event: RoomObjectWallMouseEvent): boolean {
        this.calls.push({ kind: 'moveWallItemTo', args: [objectId] });

        if (!(this.placement.wall ?? true)) return false;

        const handle = this.peek(objectId, RoomObjectCategoryEnum.Wall);

        if (!handle) return false;

        handle.setLocation(event.wallLocation);
        handle.setDirection(new Vector3d(event.direction));

        return true;
    }

    moveUnitTo(objectId: number, event: RoomObjectTileMouseEvent): boolean {
        const x = Math.trunc(event.tileX + 0.5);
        const y = Math.trunc(event.tileY + 0.5);

        this.calls.push({ kind: 'moveUnitTo', args: [objectId, x, y] });

        if (!(this.placement.unitTile?.(x, y) ?? true)) return false;

        this.peek(objectId, RoomObjectCategoryEnum.Unit)?.setLocation(
            new Vector3d(x, y, 0),
        );

        return true;
    }

    nextValidDirection(): number | undefined {
        return this.placement.nextDirection;
    }

    initialDirection(): number | undefined {
        return this.placement.initialDirection;
    }

    // ---- stage verbs the policy drives ----

    removeObject(objectId: number, category: RoomObjectCategoryEnum): void {
        this.calls.push({ kind: 'removeObject', args: [objectId, category] });

        if (!this.handles.delete(`${category}:${objectId}`)) return;

        this.events.emit('object-removed', { objectId, category });
    }

    updateWallItemMask(objectId: number, add: boolean): void {
        this.calls.push({ kind: 'updateWallItemMask', args: [objectId, add] });
    }

    addFurnitureFloorByTypeId(
        objectId: number,
        typeId: number,
        location: IVector3D,
        direction: IVector3D,
    ): boolean {
        const handle = this.addObject(RoomObjectCategoryEnum.Floor, objectId, 'ghost');

        handle.location = new Vector3d(location.x, location.y, location.z);
        handle.direction = new Vector3d(direction.x, direction.y, direction.z);
        handle.values.set('furniture_type_id', typeId);

        this.calls.push({
            kind: 'addFurnitureFloorByTypeId',
            args: [objectId, typeId],
        });
        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Floor,
        });

        return true;
    }

    addFurnitureWallByVector(objectId: number, typeId: number): boolean {
        this.addObject(RoomObjectCategoryEnum.Wall, objectId, 'ghost_wall').values.set(
            'furniture_type_id',
            typeId,
        );
        this.calls.push({ kind: 'addFurnitureWallByVector', args: [objectId, typeId] });
        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Wall,
        });

        return true;
    }

    addRoomObjectUser(objectId: number): boolean {
        this.addObject(RoomObjectCategoryEnum.Unit, objectId, 'pet');
        this.calls.push({ kind: 'addRoomObjectUser', args: [objectId] });
        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Unit,
        });

        return true;
    }

    // ---- test helpers ----

    addObject(
        category: RoomObjectCategoryEnum,
        objectId: number,
        type = 'chair',
        model: Record<string, unknown> = {},
    ): FakeHandle {
        const handle = new FakeHandle(objectId, category, type, this.calls);

        for (const [key, value] of Object.entries(model)) handle.values.set(key, value);

        this.handles.set(`${category}:${objectId}`, handle);

        return handle;
    }

    peek(objectId: number, category: RoomObjectCategoryEnum): FakeHandle | undefined {
        return this.handles.get(`${category}:${objectId}`);
    }

    kinds(): string[] {
        return this.calls.map(call => call.kind);
    }

    get roomBusListeners(): number {
        return this.roomBus.size;
    }

    asStage(): RoomStage {
        return this as unknown as RoomStage;
    }

    asFrameEmitter(): RoomFrameEmitter {
        return this.frames as unknown as RoomFrameEmitter;
    }
}
