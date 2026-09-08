import {
    RoomObjectOperationType,
    RoomObjectWidgetRequestEvent,
} from '@nitrodevco/nitro-api';
import { clothing } from '../clothing.state.svelte';
import { room, roomBuild, roomPick } from '#base/features/room/api';
import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';

/** Clothing owns its room-widget integration; the subscription follows the active stage. */
export const clothingRoomHandler = (): void => {
    onRoomEvent(
        () => room.stage,
        'object-widget-request',
        event => {
            if (
                event.type !==
                    RoomObjectWidgetRequestEvent.PURCHASABLE_CLOTHING_CONFIRMATION_DIALOG ||
                roomPick.isPicking ||
                roomBuild.operationType !== RoomObjectOperationType.OBJECT_UNDEFINED
            )
                return;
            clothing.open(event.objectId);
        },
    );
};
