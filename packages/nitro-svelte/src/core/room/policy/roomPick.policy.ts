import {
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
} from '@nitrodevco/nitro-api';

import { roomPick } from '../roomPick.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Pointing at things for the editor (D-W18). While a pick is running this module claims
 * every click: the selection and pointer policies both stand down on `roomPick.isPicking`,
 * so a pick never walks the player, never opens an infostand and never commits a build
 * gesture. It computes no geometry — a tile arrives already resolved on the tile event.
 */
export const roomPickPolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;

    ctx.on('object-mouse', event => {
        if (!roomPick.isPicking) return;
        if (event.type !== RoomObjectMouseEvent.CLICK) return;

        const category = stage.objects.categoryForType(event.objectType);

        switch (category) {
            case RoomObjectCategoryEnum.Floor:
            case RoomObjectCategoryEnum.Wall:
                roomPick.toggleFurni(event.objectId, category);
                return;
            case RoomObjectCategoryEnum.Unit:
                roomPick.togglePlayer(event.objectId);
                return;
            case RoomObjectCategoryEnum.Room:
                if (event instanceof RoomObjectTileMouseEvent) {
                    roomPick.toggleTile(event.tileXAsInt, event.tileYAsInt);
                }

                return;
        }
    });

    /* A picked thing that leaves the room leaves the pick with it. */
    ctx.on('object-removed', ({ objectId, category }) => {
        if (!roomPick.isPicking) return;

        if (category === RoomObjectCategoryEnum.Unit) roomPick.dropPlayer(objectId);
        else roomPick.dropFurni(objectId, category);
    });

    /*
     * The canvas cursor says the room is answering a question. Polled on the ticker and
     * written only when it flips, the way the pointer policy owns its "clickable" cursor —
     * a policy owns no rune and cannot react to the state singleton any other way.
     */
    let showingCrosshair = false;

    ctx.onFrame(() => {
        if (roomPick.isPicking === showingCrosshair) return;

        showingCrosshair = roomPick.isPicking;

        ctx.setCursor(showingCrosshair ? 'crosshair' : 'auto');
    });
};
