import type { IRoomObject } from '@nitrodevco/nitro-api';
import {
    RoomObjectBadgeAssetEvent,
    RoomObjectDataRequestEvent,
    RoomObjectDimmerStateUpdateEvent,
    RoomObjectEvent,
    RoomObjectFloorHoleEvent,
    RoomObjectFurnitureActionEvent,
    RoomObjectHSLColorEnableEvent,
    RoomObjectMouseEvent,
    RoomObjectMoveEvent,
    RoomObjectPlaySoundIdEvent,
    RoomObjectRoomAdEvent,
    RoomObjectSamplePlaybackEvent,
    RoomObjectStateChangedEvent,
    RoomObjectTileMouseEvent,
    RoomObjectWallMouseEvent,
    RoomObjectWidgetRequestEvent,
    Vector3d,
} from '@nitrodevco/nitro-api';
import { describe, expect, it } from 'vitest';

import { resolveObjectEventKind } from '../room/RoomEventBus';

const fakeObject = { id: 1, instanceId: 1, type: 'x' } as unknown as IRoomObject;

describe('object event kind bridge', () => {
    // every event class the kept logic classes dispatch (grep inventory of
    // room/object/logic/**), and the typed kind each must resolve to
    const bridged: [string, RoomObjectEvent, string][] = [
        ['RoomObjectMouseEvent', new RoomObjectMouseEvent('t', fakeObject, -1, false, false, false, false), 'object-mouse'],
        ['RoomObjectTileMouseEvent', new RoomObjectTileMouseEvent('t', fakeObject, -1, 0, 0, 0, false, false, false, false), 'object-mouse'],
        ['RoomObjectWallMouseEvent', new RoomObjectWallMouseEvent('t', fakeObject, -1, new Vector3d(), new Vector3d(), new Vector3d(), 0, 0, 0, false, false, false, false), 'object-mouse'],
        ['RoomObjectStateChangedEvent', new RoomObjectStateChangedEvent('t', fakeObject), 'object-state-changed'],
        ['RoomObjectMoveEvent', new RoomObjectMoveEvent('t', fakeObject), 'object-move'],
        ['RoomObjectFurnitureActionEvent', new RoomObjectFurnitureActionEvent('t', fakeObject), 'object-furniture-action'],
        ['RoomObjectWidgetRequestEvent', new RoomObjectWidgetRequestEvent('t', fakeObject), 'object-widget-request'],
        ['RoomObjectRoomAdEvent', new RoomObjectRoomAdEvent('t', fakeObject), 'object-room-ad'],
        ['RoomObjectFloorHoleEvent', new RoomObjectFloorHoleEvent('t', fakeObject), 'object-floor-hole'],
        ['RoomObjectBadgeAssetEvent', new RoomObjectBadgeAssetEvent('t', fakeObject, 'badge'), 'object-badge-asset'],
        ['RoomObjectDimmerStateUpdateEvent', new RoomObjectDimmerStateUpdateEvent(fakeObject, 0, 0, 0, 0, 0), 'object-dimmer-state'],
        ['RoomObjectPlaySoundIdEvent', new RoomObjectPlaySoundIdEvent('t', fakeObject, 's'), 'object-play-sound'],
        ['RoomObjectDataRequestEvent', new RoomObjectDataRequestEvent('t', fakeObject), 'object-data-request'],
        ['RoomObjectSamplePlaybackEvent', new RoomObjectSamplePlaybackEvent('t', fakeObject, 1), 'object-sample-playback'],
        ['RoomObjectHSLColorEnableEvent', new RoomObjectHSLColorEnableEvent('t', fakeObject, false, 0, 0, 0), 'object-hsl-color'],
    ];

    it('covers every dispatched event class with a typed kind', () => {
        for (const [name, event, kind] of bridged) {
            expect(resolveObjectEventKind(event), name).toBe(kind);
        }
    });

    it('play-sound stays distinct from its furniture-action parent', () => {
        expect(resolveObjectEventKind(new RoomObjectPlaySoundIdEvent('t', fakeObject, 's'))).toBe('object-play-sound');
        expect(resolveObjectEventKind(new RoomObjectFurnitureActionEvent('t', fakeObject))).toBe('object-furniture-action');
    });

    it('unmapped classes resolve to undefined (logged as unbridged by the handler)', () => {
        class UnknownEvent extends RoomObjectEvent { }

        expect(resolveObjectEventKind(new UnknownEvent('t', fakeObject))).toBeUndefined();
    });
});
