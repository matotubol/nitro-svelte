import {
    RoomControllerLevelEnum,
    RoomObjectCategoryEnum,
    RoomObjectFurnitureActionEvent,
    RoomObjectMouseEvent,
    RoomObjectOperationType,
    RoomObjectTileMouseEvent,
    RoomObjectUserTypeName,
    RoomObjectWallMouseEvent,
} from '@nitrodevco/nitro-api';
import { MouseEventType } from '@nitrodevco/nitro-renderer';

import { room } from '../room.state.svelte';
import { roomPick } from '../roomPick.state.svelte';
import { roomBuild } from '../roomBuild.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * What a click means. The picker hands one pointer gesture to every object under it,
 * front to back, then to the room itself; this module decides which of them gets to act
 * on it and turns the survivor into a walk, a use, or a build gesture.
 *
 * Selection is deliberately absent — roomSelection.policy is a second, independent
 * subscriber on the same `object-mouse` stream.
 */

// One dedupe slot per (category, event type): 3 live categories x 5 deduped types, so
// one flat Int32Array indexed by hand rather than a nested Map.
const TYPE_SLOTS = 8;
const CATEGORY_SLOTS = 4;

// only types that can arrive more than once for one gesture are deduped; anything
// unlisted always passes through, matching legacy roll-over/roll-out
const TYPE_INDEX = new Map<string, number>([
    [MouseEventType.MOUSE_CLICK, 0],
    [MouseEventType.DOUBLE_CLICK, 1],
    [MouseEventType.MOUSE_MOVE, 2],
    [MouseEventType.MOUSE_DOWN, 3],
    [MouseEventType.MOUSE_UP, 4],
]);

// the room and the units keep their own buckets; everything else shares one, so the
// first furni under the pointer claims the gesture for all of them
const categorySlot = (category: RoomObjectCategoryEnum): number => {
    switch (category) {
        case RoomObjectCategoryEnum.Room:
            return 0;
        case RoomObjectCategoryEnum.Unit:
            return 1;
        default:
            return 2;
    }
};

export const roomPointerPolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;
    const eventIds = new Int32Array(CATEGORY_SLOTS * TYPE_SLOTS);

    const slot = (category: RoomObjectCategoryEnum, type: string): number => {
        const typeIndex = TYPE_INDEX.get(type);

        return typeIndex === undefined
            ? -1
            : categorySlot(category) * TYPE_SLOTS + typeIndex;
    };

    /** "this gesture is spoken for" — later handlers for the same id stand down */
    const claim = (
        category: RoomObjectCategoryEnum,
        type: string,
        eventId: number,
    ): void => {
        const index = slot(category, type);

        if (index >= 0) eventIds[index] = eventId;
    };

    /*
     * Owners of the "clickable" cursor, one packed number per (category, id).
     * canvas.style.cursor is a DOM write on a hot path, so it is touched only when the
     * set empties or fills. Multiplied rather than shifted — object ids outgrow the 24
     * bits a shift would leave them.
     */
    const cursorOwners = new Set<number>();
    const ownerKey = (objectId: number, category: RoomObjectCategoryEnum): number =>
        category * 0x100000000 + objectId;

    const setCursorOwner = (
        objectId: number,
        category: RoomObjectCategoryEnum,
        owned: boolean,
    ): void => {
        const key = ownerKey(objectId, category);
        const wasEmpty = cursorOwners.size === 0;

        if (owned) cursorOwners.add(key);
        else cursorOwners.delete(key);

        if (wasEmpty !== (cursorOwners.size === 0))
            ctx.setCursor(wasEmpty ? 'pointer' : 'auto');
    };

    /* Clicking a chair or a bed walks onto the seat you clicked, not past it. */
    const walkOntoFurni = (event: RoomObjectMouseEvent): boolean => {
        if (
            stage.objects.categoryForObject(event.object) !==
            RoomObjectCategoryEnum.Floor
        )
            return false;

        // handles die with their object; look one up per event, never hold it
        const handle = stage.objects.get(RoomObjectCategoryEnum.Floor, event.objectId);

        if (!handle) return false;

        const surface = stage.surfaceLocation(handle, event);

        if (!surface) return false;

        room.walkTo(surface.x, surface.y);

        return true;
    };

    /* Dropping a dragged item. On the room it lands; on an avatar it is a gift. */
    const onMoveClick = (
        event: RoomObjectMouseEvent,
        category: RoomObjectCategoryEnum,
    ): void => {
        if (category === RoomObjectCategoryEnum.Room) {
            roomBuild.commitMove();

            return;
        }

        if (category !== RoomObjectCategoryEnum.Unit) return;

        // a plant is furniture wearing an avatar's category: it lands on the tile
        if (event.objectType === RoomObjectUserTypeName.MonsterPlant)
            roomBuild.commitMove();

        if (event.eventId)
            claim(
                RoomObjectCategoryEnum.Room,
                MouseEventType.MOUSE_CLICK,
                event.eventId,
            );

        roomBuild.placeOnUser(event.objectId, category);
    };

    /* Same shape for an item coming out of the inventory rather than off the floor. */
    const onPlaceClick = (
        event: RoomObjectMouseEvent,
        category: RoomObjectCategoryEnum,
    ): void => {
        const commit = () =>
            roomBuild.commitPlace(
                event instanceof RoomObjectTileMouseEvent,
                event instanceof RoomObjectWallMouseEvent,
            );

        if (category === RoomObjectCategoryEnum.Room) {
            commit();

            return;
        }

        if (category !== RoomObjectCategoryEnum.Unit) return;

        switch (event.objectType) {
            case RoomObjectUserTypeName.MonsterPlant:
            case RoomObjectUserTypeName.RentableBot:
                commit();
                return;
            default:
                if (event.eventId)
                    claim(
                        RoomObjectCategoryEnum.Room,
                        MouseEventType.MOUSE_CLICK,
                        event.eventId,
                    );

                roomBuild.placeOnUser(event.objectId, category);
                return;
        }
    };

    /* No gesture in flight: walk, use, or a modified click that starts one. */
    const onIdleClick = (
        event: RoomObjectMouseEvent,
        category: RoomObjectCategoryEnum,
        didWalk: boolean,
    ): void => {
        if (category === RoomObjectCategoryEnum.Room) {
            // only a floor tile is walkable; a wall or the void behind it is not
            if (!didWalk && event instanceof RoomObjectTileMouseEvent)
                room.walkTo(event.tileXAsInt, event.tileYAsInt);

            return;
        }

        let consumed = didWalk;

        if (category === RoomObjectCategoryEnum.Unit) {
            // ctrl picks a bot or a plant back up, shift turns a plant
            if (event.ctrlKey && !event.altKey && !event.shiftKey) {
                if (
                    event.objectType === RoomObjectUserTypeName.RentableBot ||
                    event.objectType === RoomObjectUserTypeName.MonsterPlant
                ) {
                    roomBuild.requestPickup(event.objectId, category);
                }
            } else if (
                !event.ctrlKey &&
                !event.altKey &&
                event.shiftKey &&
                event.objectType === RoomObjectUserTypeName.MonsterPlant
            ) {
                roomBuild.rotate(event.objectId, category, true);
            }

            // clicking a person is never also a walk to the tile they stand on
            consumed = true;
        } else if (
            category === RoomObjectCategoryEnum.Floor ||
            category === RoomObjectCategoryEnum.Wall
        ) {
            if (
                !event.ctrlKey &&
                !event.altKey &&
                event.shiftKey &&
                category === RoomObjectCategoryEnum.Floor
            ) {
                if (roomBuild.canManipulate(event.objectId, category))
                    roomBuild.rotate(event.objectId, category, true);
            } else if (event.ctrlKey && !event.altKey && !event.shiftKey) {
                roomBuild.requestPickup(event.objectId, category);
            }
        }

        // an object that consumed the click claims the room's slot, so the walkable tile
        // under the sofa you sat on does not also walk you there
        if (event.eventId && consumed)
            claim(
                RoomObjectCategoryEnum.Room,
                MouseEventType.MOUSE_CLICK,
                event.eventId,
            );
    };

    const onClick = (event: RoomObjectMouseEvent): void => {
        const category = stage.objects.categoryForObject(event.object);
        const operation = roomBuild.operationType;
        const idle = operation === RoomObjectOperationType.OBJECT_UNDEFINED;
        const didWalk = idle && walkOntoFurni(event);

        // a modified click is a build gesture, never a use
        if (!event.altKey && !event.ctrlKey && !event.shiftKey) {
            switch (category) {
                case RoomObjectCategoryEnum.Floor:
                case RoomObjectCategoryEnum.Wall:
                    room.clickFurni(event.objectId, category);
                    break;
                case RoomObjectCategoryEnum.Unit:
                    room.clickUser(event.objectId);
                    break;
            }
        }

        switch (operation) {
            case RoomObjectOperationType.OBJECT_MOVE:
                onMoveClick(event, category);
                return;
            case RoomObjectOperationType.OBJECT_PLACE:
                onPlaceClick(event, category);
                return;
            default:
                onIdleClick(event, category, didWalk);
                return;
        }
    };

    /*
     * Raw pointer stream. The event reaches every object it hit, so the first to claim an
     * id for its category silences the rest; the survivor runs the object's own logic,
     * which is what turns a sprite hit into the tile/wall/furni events above.
     */
    ctx.on('canvas-mouse', ({ event, object }) => {
        if (!object) return;

        const type = stage.objects.categoryForObject(object);
        const category =
            type === RoomObjectCategoryEnum.Room
                ? type
                : RoomObjectCategoryEnum.Minimum;
        const index = slot(category, event.type);

        if (index >= 0) {
            if (eventIds[index] === event.eventId) return;

            if (event.eventId) eventIds[index] = event.eventId;
        }

        object.mouseHandler?.mouseEvent(event, stage.geometry);
    });

    ctx.on('object-mouse', event => {
        // a running pick claims every gesture: no walk, no use, no build (D-W18)
        if (roomPick.isPicking) return;

        switch (event.type) {
            case RoomObjectMouseEvent.CLICK:
                onClick(event);
                return;
            case RoomObjectMouseEvent.MOUSE_MOVE:
                // only the room reports where a drag currently is: an item being moved is
                // under the cursor, so it can never report its own drop
                if (
                    stage.objects.categoryForObject(event.object) !==
                    RoomObjectCategoryEnum.Room
                )
                    return;

                if (roomBuild.operationType === RoomObjectOperationType.OBJECT_MOVE)
                    roomBuild.dragTo(event);
                else if (
                    roomBuild.operationType === RoomObjectOperationType.OBJECT_PLACE
                )
                    roomBuild.previewPlace(event);

                return;
            case RoomObjectMouseEvent.MOUSE_DOWN: {
                if (
                    roomBuild.operationType !== RoomObjectOperationType.OBJECT_UNDEFINED
                )
                    return;

                const category = stage.objects.categoryForObject(event.object);
                const grabbable =
                    category === RoomObjectCategoryEnum.Floor ||
                    category === RoomObjectCategoryEnum.Wall ||
                    event.objectType === RoomObjectUserTypeName.MonsterPlant;

                if (!grabbable) return;

                // alt-press grabs anywhere; inside build mode a bare press does
                const grabbing =
                    (event.altKey && !event.ctrlKey && !event.shiftKey) ||
                    (roomBuild.isDecorating && !(event.ctrlKey || event.shiftKey));

                if (grabbing) roomBuild.beginMove(event.objectId, category);

                return;
            }
            default:
                // DOUBLE_CLICK, MOUSE_ENTER and MOUSE_LEAVE belong to the selection
                // policy; MOUSE_UP has never meant anything on its own
                return;
        }
    });

    /* Furniture logic asks for the cursor when the pointer is over something it will
       react to — but furniture only reacts for someone with rights in the room. */
    ctx.on('object-furniture-action', event => {
        const category = stage.objects.categoryForObject(event.object);

        switch (event.type) {
            case RoomObjectFurnitureActionEvent.MOUSE_BUTTON: {
                const needsRights =
                    category === RoomObjectCategoryEnum.Floor ||
                    category === RoomObjectCategoryEnum.Wall;

                if (needsRights && room.controllerLevel < RoomControllerLevelEnum.Guest)
                    return;

                setCursorOwner(event.objectId, category, true);
                return;
            }
            case RoomObjectFurnitureActionEvent.MOUSE_ARROW:
                setCursorOwner(event.objectId, category, false);
                return;
        }
    });
};
