import {
    RoomObjectCategoryEnum,
    RoomObjectFurnitureActionEvent,
    RoomObjectOperationType,
    RoomObjectStateChangedEvent,
    RoomObjectWidgetRequestEvent,
} from '@nitrodevco/nitro-api';

import { room } from '../room.state.svelte';
import { roomGuildFurniture } from '../roomGuildFurniture.state.svelte';
import { roomPresent } from '../roomPresent.state.svelte';
import { readFurniInfo } from '../infostand/infostandFurnitureInfo';
import { roomBuild } from '../roomBuild.state.svelte';
import { roomPick } from '../roomPick.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Using furniture. A double click reaches the object's own logic through the pointer
 * policy's canvas relay; the logic answers on this stream, already interpreted, and all
 * that is left is which verb goes on the wire. The resulting state is the server's.
 *
 * Only live, placed furniture can send an action while the player is interacting.
 */
export const roomUsePolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;

    ctx.on('object-widget-request', event => {
        if (
            roomPick.isPicking ||
            roomBuild.operationType !== RoomObjectOperationType.OBJECT_UNDEFINED ||
            stage.objects.categoryForObject(event.object) !==
                RoomObjectCategoryEnum.Floor
        )
            return;
        switch (event.type) {
            case RoomObjectWidgetRequestEvent.CLOSE_FURNI_CONTEXT_MENU:
                roomGuildFurniture.close(event.objectId);
                return;
            case RoomObjectWidgetRequestEvent.GUILD_FURNI_CONTEXT_MENU:
                roomGuildFurniture.inspect(event.objectId);
                return;
            case RoomObjectWidgetRequestEvent.INERNAL_LINK:
                roomGuildFurniture.inspect(event.objectId, true);
                return;
            case RoomObjectWidgetRequestEvent.PRESENT:
                break;
            default:
                return;
        }
        const info = readFurniInfo(stage, event.objectId, RoomObjectCategoryEnum.Floor);
        if (info) roomPresent.inspect(info);
    });

    ctx.on('object-removed', ({ objectId, category }) => {
        roomPresent.removed(objectId, category);
        if (category === RoomObjectCategoryEnum.Floor)
            roomGuildFurniture.close(objectId);
    });

    ctx.on('object-furniture-action', event => {
        if (roomPick.isPicking) return;
        if (roomBuild.operationType !== RoomObjectOperationType.OBJECT_UNDEFINED)
            return;

        const category = stage.objects.categoryForObject(event.object);
        if (category !== RoomObjectCategoryEnum.Floor) return;
        if (!stage.objects.get(category, event.objectId)) return;

        switch (event.type) {
            case RoomObjectFurnitureActionEvent.ENTER_ONEWAYDOOR:
                room.enterOneWayDoor(event.objectId);
                return;
            case RoomObjectFurnitureActionEvent.DICE_ACTIVATE:
                room.throwDice(event.objectId);
                return;
            case RoomObjectFurnitureActionEvent.DICE_OFF:
                room.closeDice(event.objectId);
                return;
        }
    });

    ctx.on('object-state-changed', event => {
        // the relay cannot check either gate — it does not yet know what the click means
        if (roomPick.isPicking) return;
        if (roomBuild.operationType !== RoomObjectOperationType.OBJECT_UNDEFINED)
            return;

        const category = stage.objects.categoryForObject(event.object);

        if (
            category !== RoomObjectCategoryEnum.Floor &&
            category !== RoomObjectCategoryEnum.Wall
        )
            return;

        // an object that already left the room takes its use with it
        if (!stage.objects.get(category, event.objectId)) return;

        switch (event.type) {
            case RoomObjectStateChangedEvent.STATE_CHANGE:
                room.useFurni(event.objectId, category, event.state);
                return;
            case RoomObjectStateChangedEvent.STATE_RANDOM:
                // only a floor item rolls; a wall item has the one verb
                if (category === RoomObjectCategoryEnum.Floor)
                    room.randomizeFurniState(event.objectId, event.state);
                else room.useFurni(event.objectId, category, event.state);

                return;
        }
    });
};
