import { RoomObjectCategoryEnum, RoomObjectMouseEvent } from '@nitrodevco/nitro-api';

import { roomPick } from '../roomPick.state.svelte';
import { roomSelection } from '../roomSelection.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Translates pointer intent into calls on roomSelection.state, and is the only producer
 * of the five widget events on the room bus. Nothing here needs the disposer: both
 * subscriptions are on the room bus, which RoomStage.dispose() clears unconditionally.
 */
export const roomSelectionPolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;
    let objectClickId: number | undefined;

    ctx.on('object-mouse', event => {
        // a pick owns the whole gesture: clicking a member of the answer is not
        // clicking the thing (D-W18)
        if (roomPick.isPicking) return;

        const category = stage.objects.categoryForType(event.objectType);

        switch (event.type) {
            case RoomObjectMouseEvent.CLICK:
                // a click on the room reads as "clicked away" — except while build mode
                // has an operation in flight, where it is the click that commits it
                if (category === RoomObjectCategoryEnum.Room) {
                    // The floor behind furniture receives the same click. It must
                    // not dismiss the infostand opened by that object.
                    if (event.eventId > 0 && event.eventId === objectClickId) return;
                    if (!roomSelection.isOperationActive) roomSelection.deselect(stage);

                    return;
                }

                if (
                    category === RoomObjectCategoryEnum.Floor ||
                    category === RoomObjectCategoryEnum.Wall ||
                    category === RoomObjectCategoryEnum.Unit
                )
                    objectClickId = event.eventId;

                // modifier-key clicks (rotate, pick up) select first either way
                roomSelection.select(stage, event.objectId, category);

                return;
            case RoomObjectMouseEvent.DOUBLE_CLICK:
                stage.events.emit('object-double-clicked', {
                    objectId: event.objectId,
                    category,
                });

                return;
            case RoomObjectMouseEvent.MOUSE_ENTER:
                stage.events.emit('object-roll-over', {
                    objectId: event.objectId,
                    category,
                });

                return;
            case RoomObjectMouseEvent.MOUSE_LEAVE:
                stage.events.emit('object-roll-out', {
                    objectId: event.objectId,
                    category,
                });

                return;
        }
    });

    /* Furniture picked up, or a user who walked out, takes the selection with it. */
    ctx.on('object-removed', ({ objectId, category }) => {
        if (roomSelection.isSelected(objectId, category)) roomSelection.deselect(stage);
    });
};
