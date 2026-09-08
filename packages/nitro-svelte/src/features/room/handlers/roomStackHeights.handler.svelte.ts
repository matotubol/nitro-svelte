import { HeightMapMessage, HeightMapUpdateMessage } from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { room } from '../room.state.svelte';

/*
 * The stacking height map. The app parses the packet and hands the grid over, keeping
 * nothing: every query against it is engine work and lives in the renderer
 * (PACKAGE-CONTRACT.md, placement question 2).
 *
 * Both packets arrive after OpenConnectionMessage — verified against turbo-cloud's
 * RoomService entry sequence — so the stage always exists and there is nothing to defer.
 */
export const roomStackHeightsHandler = (): void => {
    listen(HeightMapMessage, data => {
        room.stage?.update.setStackingHeightMap(data.width, data.height, data.heights);
    });

    listen(HeightMapUpdateMessage, data => {
        if (!data.heightUpdates.length) return;

        room.stage?.update.updateStackingHeights(data.heightUpdates);
    });
};
