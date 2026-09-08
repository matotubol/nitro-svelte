import {
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
    Vector3d,
} from '@nitrodevco/nitro-api';
import {
    ObjectTileCursorUpdateMessage,
    RoomSpecialIds,
} from '@nitrodevco/nitro-renderer';

import type { RoomPolicyModule } from './RoomPolicy';

/*
 * The tile highlight under the pointer. It is a room object like any other and its logic
 * owns the fade, so this module only tells it where to be. Pointer-driven rather than
 * frame-driven: the cursor cannot move without a pointer event.
 */
export const roomCursorPolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;

    /* A hit on walkable furni highlights the surface tile, not the floor below. */
    const overFurni = (
        event: RoomObjectMouseEvent,
    ): ObjectTileCursorUpdateMessage | undefined => {
        if (
            stage.objects.categoryForObject(event.object) !==
            RoomObjectCategoryEnum.Floor
        )
            return undefined;

        const handle = stage.objects.get(RoomObjectCategoryEnum.Floor, event.objectId);

        if (!handle) return undefined;

        const surface = stage.surfaceLocation(handle, event);

        if (!surface) return undefined;

        // the tile is the item's own z; the surface height rides along separately
        return new ObjectTileCursorUpdateMessage(
            new Vector3d(surface.x, surface.y, handle.location.z),
            surface.z,
            true,
            event.eventId,
        );
    };

    const update = (event: RoomObjectMouseEvent, hideOffTile: boolean): void => {
        const cursor = stage.objects.get(
            RoomObjectCategoryEnum.Cursor,
            RoomSpecialIds.CURSOR,
        );

        if (!cursor) return;

        if (event instanceof RoomObjectTileMouseEvent) {
            cursor.apply(
                new ObjectTileCursorUpdateMessage(
                    new Vector3d(event.tileXAsInt, event.tileYAsInt, event.tileZAsInt),
                    0,
                    true,
                    event.eventId,
                ),
            );

            return;
        }

        if (event.object?.id !== RoomSpecialIds.ROOM) {
            const message = overFurni(event);

            if (message) cursor.apply(message);

            return;
        }

        // the room reported a hit that is not a tile — a wall, or past the floor. Only a
        // move hides the cursor: a click there must not blink it away.
        if (hideOffTile)
            cursor.apply(
                new ObjectTileCursorUpdateMessage(undefined, 0, false, event.eventId),
            );
    };

    ctx.on('object-mouse', event => {
        switch (event.type) {
            case RoomObjectMouseEvent.MOUSE_MOVE:
                update(event, true);
                return;
            case RoomObjectMouseEvent.CLICK:
                update(event, false);
                return;
        }
    });
};
