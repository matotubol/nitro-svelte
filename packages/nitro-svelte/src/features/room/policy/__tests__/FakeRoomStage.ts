import type {
    IRoomObject,
    IRoomObjectUpdateMessage,
    IVector3D,
} from '@nitrodevco/nitro-api';
import { RoomObjectCategoryEnum, Vector3d } from '@nitrodevco/nitro-api';
import type {
    RoomEventName,
    RoomEventPayloads,
    RoomObjectHandle,
    RoomStage,
    TileHighlight,
} from '@nitrodevco/nitro-renderer';

import type { RoomFrameEmitter, RoomPolicyCanvas } from '../RoomPolicy';

/*
 * Headless stand-in for a RoomStage. A policy module is plain TS over an injected
 * stage, so the whole interaction layer runs in node with no GPU, no canvas and
 * no renderer — the same trick the renderer's own FakeRoomObject plays a level
 * down.
 *
 * Both buses count their listeners, which is the only way to assert the leak
 * contract from the outside: `dispose()` has to leave both at zero.
 *
 * The camera, selection and build suites keep their own stage doubles, shaped
 * around what each of them asserts (recorded camera verbs, per-object engine
 * message logs, a placement oracle). They share the bus below rather than the
 * whole fake — folding their assertions into one object would weaken all three.
 */
export class CountingBus {
    private readonly listeners = new Map<string, Set<(payload: never) => void>>();

    on(name: string, cb: (payload: never) => void): () => void {
        let set = this.listeners.get(name);

        if (!set) {
            set = new Set();

            this.listeners.set(name, set);
        }

        set.add(cb);

        return () => set.delete(cb);
    }

    emit(name: string, payload: unknown): void {
        // copied: a listener may remove an object and re-enter this bus
        for (const cb of [...(this.listeners.get(name) ?? [])])
            (cb as (payload: unknown) => void)(payload);
    }

    get size(): number {
        let total = 0;

        for (const set of this.listeners.values()) total += set.size;

        return total;
    }
}

export type FakeHandleOptions = {
    location?: IVector3D;
    direction?: IVector3D;
    /** the state the object shows, as a pick snapshots it */
    state?: number;
    /** RoomObjectVariableEnum keys the policy reads off the model */
    model?: Record<string, unknown>;
};

/** Records the update DTOs a policy pushes at an object (tile cursor, ghosts). */
export class FakeRoomObjectHandle {
    readonly applied: IRoomObjectUpdateMessage[] = [];
    readonly id: number;
    readonly category: RoomObjectCategoryEnum;
    readonly state: number;
    location: IVector3D;
    direction: IVector3D;

    private readonly model: Map<string, unknown>;

    constructor(
        id: number,
        category: RoomObjectCategoryEnum,
        options: FakeHandleOptions = {},
    ) {
        this.id = id;
        this.category = category;
        this.state = options.state ?? 0;
        this.location = options.location ?? new Vector3d();
        this.direction = options.direction ?? new Vector3d();
        this.model = new Map(Object.entries(options.model ?? {}));
    }

    getModelValue<T>(key: string): T {
        return this.model.get(key) as T;
    }

    setModelValue(key: string, value: unknown): void {
        this.model.set(key, value);
    }

    apply(message: IRoomObjectUpdateMessage): void {
        this.applied.push(message);
    }

    asHandle(): RoomObjectHandle {
        return this as unknown as RoomObjectHandle;
    }
}

export class FakeRoomStage {
    /** the stage bus, which outlives rooms — counted separately for the same reason */
    readonly frames = new CountingBus();
    readonly canvas: RoomPolicyCanvas = { style: { cursor: 'auto' } };
    /** opaque here: it is only ever handed straight back to an object's logic */
    readonly geometry = {};
    /** what a policy module put BACK on the bus — the widget-event contracts */
    readonly emitted: { name: string; payload: unknown }[] = [];
    /** one entry per objects.get — a policy retaining a handle leaves this flat */
    readonly lookups: { category: RoomObjectCategoryEnum; objectId: number }[] = [];
    /** every set of lit tiles the editor handed the stage, latest last (D-E41) */
    readonly tileHighlights: TileHighlight[][] = [];

    private readonly roomBus = new CountingBus();
    private readonly handles = new Map<string, FakeRoomObjectHandle>();
    private readonly categories = new Map<string, RoomObjectCategoryEnum>();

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

            return this.handles.get(`${category}:${objectId}`)?.asHandle();
        },
        all: (): RoomObjectHandle[] =>
            [...this.handles.values()].map(handle => handle.asHandle()),
        categoryForObject: (object: IRoomObject): RoomObjectCategoryEnum =>
            this.categories.get(object.type) ?? RoomObjectCategoryEnum.Minimum,
    };

    constructor() {
        // the room stand-in exists from room init on, like the real stage
        this.categories.set('room', RoomObjectCategoryEnum.Room);
    }

    get roomBusListeners(): number {
        return this.roomBus.size;
    }

    get frameListeners(): number {
        return this.frames.size;
    }

    get cursor(): string {
        return this.canvas.style.cursor;
    }

    /** register the category the stage resolves an object type to */
    setCategory(type: string, category: RoomObjectCategoryEnum): this {
        this.categories.set(type, category);

        return this;
    }

    addObject(
        category: RoomObjectCategoryEnum,
        objectId: number,
        options: FakeHandleOptions = {},
    ): FakeRoomObjectHandle {
        const handle = new FakeRoomObjectHandle(objectId, category, options);

        this.handles.set(`${category}:${objectId}`, handle);

        return handle;
    }

    removeObject(category: RoomObjectCategoryEnum, objectId: number): void {
        this.handles.delete(`${category}:${objectId}`);
    }

    setTileHighlights(tiles: readonly TileHighlight[]): void {
        this.tileHighlights.push([...tiles]);
    }

    /** the tiles lit right now, as the last call left them */
    get litTiles(): TileHighlight[] {
        return this.tileHighlights.at(-1) ?? [];
    }

    /** drive a synthetic room-bus event, exactly as the engine would */
    fire<K extends RoomEventName>(name: K, payload: RoomEventPayloads[K]): void {
        this.roomBus.emit(name, payload);
    }

    /** drive a synthetic stage-bus frame */
    frame(): void {
        this.frames.emit('frame', undefined);
    }

    asStage(): RoomStage {
        return this as unknown as RoomStage;
    }

    asFrameEmitter(): RoomFrameEmitter {
        return this.frames as unknown as RoomFrameEmitter;
    }
}

/** minimal IRoomObject for the events that carry one */
export const fakeRoomObject = (id: number, type: string): IRoomObject =>
    ({ id, type }) as unknown as IRoomObject;
