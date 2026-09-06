import {
    RoomObjectOperationType,
    RoomObjectWidgetRequestEvent,
} from '@nitrodevco/nitro-api';
import { clothing } from '#base/core/clothing/clothing.state.svelte';
import { roomBuild } from '../roomBuild.state.svelte';
import { roomPick } from '../roomPick.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

export const roomClothingPolicy: RoomPolicyModule = ctx => {
    ctx.on('object-widget-request', event => {
        if (
            event.type !==
                RoomObjectWidgetRequestEvent.PURCHASABLE_CLOTHING_CONFIRMATION_DIALOG ||
            roomPick.isPicking ||
            roomBuild.operationType !== RoomObjectOperationType.OBJECT_UNDEFINED
        )
            return;
        clothing.open(event.objectId);
    });
};
