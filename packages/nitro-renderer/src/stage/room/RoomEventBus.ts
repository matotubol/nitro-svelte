import type {
    IRoomObject,
    IRoomObjectEvent,
    IRoomSpriteMouseEvent,
} from '@nitrodevco/nitro-api';
import {
    NitroLogger,
    RoomObjectBadgeAssetEvent,
    RoomObjectDataRequestEvent,
    RoomObjectDimmerStateUpdateEvent,
    RoomObjectFloorHoleEvent,
    RoomObjectFurnitureActionEvent,
    RoomObjectHSLColorEnableEvent,
    RoomObjectMouseEvent,
    RoomObjectMoveEvent,
    RoomObjectPlaySoundIdEvent,
    RoomObjectRoomAdEvent,
    RoomObjectSamplePlaybackEvent,
    RoomObjectStateChangedEvent,
    RoomObjectWidgetRequestEvent,
} from '@nitrodevco/nitro-api';

import type { RoomPointerEvent, RoomWheelEvent } from '../interaction/PointerEvents';

export type RoomObjectEventPayload = { objectId: number; category: number };

// logic -> host bridge: every event class the kept logic classes dispatch maps to
// one typed bus kind, so subscribers get narrowed payloads without instanceof/casts
export type ObjectEventKinds = {
    'object-mouse': RoomObjectMouseEvent; // includes the tile/wall subclasses
    'object-state-changed': RoomObjectStateChangedEvent;
    'object-move': RoomObjectMoveEvent;
    'object-furniture-action': RoomObjectFurnitureActionEvent;
    'object-widget-request': RoomObjectWidgetRequestEvent;
    'object-room-ad': RoomObjectRoomAdEvent;
    'object-floor-hole': RoomObjectFloorHoleEvent;
    'object-badge-asset': RoomObjectBadgeAssetEvent;
    'object-dimmer-state': RoomObjectDimmerStateUpdateEvent;
    'object-play-sound': RoomObjectPlaySoundIdEvent;
    'object-data-request': RoomObjectDataRequestEvent;
    'object-sample-playback': RoomObjectSamplePlaybackEvent;
    'object-hsl-color': RoomObjectHSLColorEnableEvent;
};

// event class -> kind; resolution walks the event's class chain, so a subclass
// without its own row (tile/wall mouse) rides its nearest mapped ancestor
const OBJECT_EVENT_KIND_MAP = new Map<
    abstract new (...args: never[]) => IRoomObjectEvent,
    keyof ObjectEventKinds
>([
    [RoomObjectMouseEvent, 'object-mouse'],
    [RoomObjectStateChangedEvent, 'object-state-changed'],
    [RoomObjectMoveEvent, 'object-move'],
    [RoomObjectPlaySoundIdEvent, 'object-play-sound'], // exact-ctor row wins over its FurnitureActionEvent parent
    [RoomObjectFurnitureActionEvent, 'object-furniture-action'],
    [RoomObjectWidgetRequestEvent, 'object-widget-request'],
    [RoomObjectRoomAdEvent, 'object-room-ad'],
    [RoomObjectFloorHoleEvent, 'object-floor-hole'],
    [RoomObjectBadgeAssetEvent, 'object-badge-asset'],
    [RoomObjectDimmerStateUpdateEvent, 'object-dimmer-state'],
    [RoomObjectDataRequestEvent, 'object-data-request'],
    [RoomObjectSamplePlaybackEvent, 'object-sample-playback'],
    [RoomObjectHSLColorEnableEvent, 'object-hsl-color'],
]);

export function resolveObjectEventKind(
    event: IRoomObjectEvent,
): keyof ObjectEventKinds | undefined {
    let ctor: unknown = event.constructor;

    while (typeof ctor === 'function') {
        const kind = OBJECT_EVENT_KIND_MAP.get(
            ctor as abstract new (...args: never[]) => IRoomObjectEvent,
        );

        if (kind) return kind;

        ctor = Object.getPrototypeOf(ctor);
    }

    return undefined;
}

// build-mode placement result (replaces RoomEngineObjectPlacedEvent)
export type RoomObjectPlacedPayload = RoomObjectEventPayload & {
    wallLocation: string;
    x: number;
    y: number;
    z: number;
    direction: number;
    placedInRoom: boolean;
    isTileEvent: boolean;
    isWallEvent: boolean;
    instanceData: string;
};

export type RoomObjectPlacedOnUserPayload = RoomObjectEventPayload & {
    placedOnObjectId: number;
    placedOnCategory: number;
};

// payloads per event; extend here as milestones add event kinds
export type RoomEventPayloads = ObjectEventKinds & {
    initialized: void;
    'object-added': RoomObjectEventPayload;
    'object-removed': RoomObjectEventPayload;
    'object-content-updated': RoomObjectEventPayload;
    // M4 pointer pipeline: raw streams from the Picker + logic classes
    pointer: RoomPointerEvent;
    wheel: RoomWheelEvent;
    'canvas-mouse': { event: IRoomSpriteMouseEvent; object: IRoomObject };
    // M4 widget stream: emitted by the host pointer policy, consumed by widgets
    'object-selected': RoomObjectEventPayload;
    'object-deselected': RoomObjectEventPayload;
    'object-roll-over': RoomObjectEventPayload;
    'object-roll-out': RoomObjectEventPayload;
    'object-double-clicked': RoomObjectEventPayload;
    'object-placed': RoomObjectPlacedPayload;
    'object-placed-on-user': RoomObjectPlacedOnUserPayload;
};

export type RoomEventName = keyof RoomEventPayloads;

// Minimal typed per-room event bus; pointer/widget events arrive in M4.
export class RoomEventBus {
    private _listeners = new Map<RoomEventName, Set<(payload: never) => void>>();

    public on<K extends RoomEventName>(
        name: K,
        cb: (payload: RoomEventPayloads[K]) => void,
    ): () => void {
        let set = this._listeners.get(name);

        if (!set) {
            set = new Set();

            this._listeners.set(name, set);
        }

        set.add(cb);

        return () => set.delete(cb);
    }

    public emit<K extends RoomEventName>(name: K, payload: RoomEventPayloads[K]): void {
        const set = this._listeners.get(name);

        if (!set) return;

        for (const cb of set) {
            try {
                (cb as (payload: RoomEventPayloads[K]) => void)(payload);
            } catch (err) {
                NitroLogger.error(err);
            }
        }
    }

    public clear(): void {
        this._listeners.clear();
    }
}
