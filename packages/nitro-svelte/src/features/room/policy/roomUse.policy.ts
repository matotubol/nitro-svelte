import {
    RoomObjectCategoryEnum,
    RoomObjectOperationType,
    RoomObjectStateChangedEvent,
} from '@nitrodevco/nitro-api';

import { room } from '../room.state.svelte';
import { roomBuild } from '../roomBuild.state.svelte';
import { roomPick } from '../roomPick.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Using furniture. A double click reaches the object's own logic through the pointer
 * policy's canvas relay; the logic answers on this stream, already interpreted, and all
 * that is left is which verb goes on the wire. The resulting state is the server's.
 *
 * Its own module because it shares no stream with anything — so its position in
 * ROOM_POLICY_MODULES is free.
 */
export const roomUsePolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;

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
