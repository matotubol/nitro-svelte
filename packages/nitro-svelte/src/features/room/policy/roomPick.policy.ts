import {
    RoomObjectCategoryEnum,
    RoomObjectMouseEvent,
    RoomObjectTileMouseEvent,
} from '@nitrodevco/nitro-api';

import { roomPick } from '../roomPick.state.svelte';
import type { RoomPolicyModule } from './RoomPolicy';

/*
 * Pointing at things for the editor (D-W18, D-E40). While a field is armed this module
 * claims every click: the selection and pointer policies both stand down on
 * `roomPick.isPicking`, so a click never walks the player, never opens an infostand and
 * never commits a build gesture. It computes no geometry — a tile arrives already
 * resolved on the tile event, and a lit tile is a cursor object whose location IS the
 * tile, so a click on it is the same click.
 */
export const roomPickPolicy: RoomPolicyModule = ctx => {
    const stage = ctx.stage;

    ctx.on('object-mouse', event => {
        if (!roomPick.isPicking) return;
        if (event.type !== RoomObjectMouseEvent.CLICK) return;

        const category = stage.objects.categoryForObject(event.object);

        switch (category) {
            case RoomObjectCategoryEnum.Floor:
            case RoomObjectCategoryEnum.Wall:
                roomPick.clickFurni(event.objectId, category);
                return;
            case RoomObjectCategoryEnum.Cursor: {
                const lit = stage.objects.get(category, event.objectId);

                if (lit)
                    roomPick.clickTile(
                        Math.round(lit.location.x),
                        Math.round(lit.location.y),
                    );

                return;
            }
            case RoomObjectCategoryEnum.Room:
                if (event instanceof RoomObjectTileMouseEvent) {
                    roomPick.clickTile(event.tileXAsInt, event.tileYAsInt);
                }

                return;
        }
    });

    /* A lit thing that leaves the room is no longer lit. */
    ctx.on('object-removed', ({ objectId, category }) => {
        if (!roomPick.isPicking) return;

        roomPick.forgetObject(objectId, category);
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
