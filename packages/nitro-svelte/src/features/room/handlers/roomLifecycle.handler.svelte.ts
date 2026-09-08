import { untrack } from 'svelte';

import { RoomPropertyKeyEnum } from '@nitrodevco/nitro-api';
import {
    CloseConnectionMessage,
    FloorHeightMapMessage,
    OpenConnectionMessage,
    RoomEntryInfoMessage,
    RoomEntryTileMessage,
    RoomPropertyMessage,
    RoomVisualizationSettingsMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';
import { socket } from '#base/runtime/net/socket.svelte';

import { room } from '../room.state.svelte';

/*
 * Room lifecycle: entering, the floor plan, and the room's own decoration.
 *
 * OpenConnectionMessage is the create signal, not RoomReadyMessage: the latter is
 * parsed and registered but no emulator relies on it for room creation.
 */

export const roomLifecycleHandler = (): void => {
    listen(OpenConnectionMessage, data => room.open(data.roomId));

    listen(CloseConnectionMessage, () => room.close());

    listen(RoomEntryInfoMessage, data => room.setOwner(data.isOwner));

    listen(RoomEntryTileMessage, data => room.setEntryTile(data));

    listen(FloorHeightMapMessage, data =>
        room.setFloorPlan(data.modelData, data.fixedWallsHeight),
    );

    listen(RoomVisualizationSettingsMessage, data => {
        const stage = room.stage;

        if (!stage) return;

        stage.update.setPlaneVisibility(!data.wallsHidden);
        // the packet already converts the wire's exponent to a thickness multiplier
        stage.update.setPlaneThickness(data.wallThickness, data.floorThickness);
    });

    listen(RoomPropertyMessage, data => {
        const stage = room.stage;

        if (!stage) return;

        switch (data.key) {
            case RoomPropertyKeyEnum.Floor:
                stage.update.setPlaneTypes(data.value, undefined, undefined);
                break;
            case RoomPropertyKeyEnum.Wallpaper:
                stage.update.setPlaneTypes(undefined, data.value, undefined);
                break;
            case RoomPropertyKeyEnum.Landscape:
                stage.update.setPlaneTypes(undefined, undefined, data.value);
                break;
        }
    });

    // Per connection epoch: the re-auth wipes connectionScope, and roomScope hangs off
    // it, so the room is already gone by the time this runs.
    // The body is untracked: sending reads the connection phase, and the handshake
    // itself moves that phase on, so a tracked body would re-enter the room mid-flush.
    $effect(() => {
        void socket.epoch;

        if (!socket.isAuthenticated) return;

        untrack(() => room.resumeSession());
    });
};
