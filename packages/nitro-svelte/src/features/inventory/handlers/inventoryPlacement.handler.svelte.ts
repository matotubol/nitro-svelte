import { room } from '#base/features/room/api';
import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';

import { inventory } from '../inventory.state.svelte';

/*
 * The repeated placement run's other half. `object-placed` is the build policy's own
 * verdict on a drop — it carries whether the ghost actually landed in the room — and the
 * run either arms the next copy off the stack or ends and brings the strip back.
 *
 * Registered in app/session/registerSession.svelte.ts alongside the furni bridge: the whole
 * point of a run is that it continues while the window is hidden, so binding it to the
 * view would end every run on its first drop.
 */
export const inventoryPlacementHandler = (): void => {
    onRoomEvent(
        () => room.stage,
        'object-placed',
        event => {
            inventory.continuePlacementRun(event.objectId, event.placedInRoom);
        },
    );
};
