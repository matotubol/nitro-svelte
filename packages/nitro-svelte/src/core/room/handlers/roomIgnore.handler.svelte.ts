import { untrack } from 'svelte';
import { user } from '#base/core/user/user.state.svelte';
import { room } from '../room.state.svelte';
import { roomUnits } from '../roomUnits.state.svelte';
import { projectRoomIgnores } from '../roomIgnore';

/** Project the account's confirmed ignore list onto this visit's player objects. */
export const roomIgnoreHandler = (): void => {
    $effect(() => {
        const stage = room.stage;
        const ignoredIds = user.ignoredUserIds;
        const units = roomUnits.all;
        if (!stage) return;

        // Renderer reads must not become dependencies of this packet-driven bridge.
        untrack(() => projectRoomIgnores(stage, units, ignoredIds));
    });
};
