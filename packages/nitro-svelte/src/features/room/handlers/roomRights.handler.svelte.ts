import { RoomControllerLevelEnum } from '@nitrodevco/nitro-api';
import {
    YouAreControllerMessage,
    YouAreNotControllerMessage,
    YouAreNotSpectatorMessage,
    YouAreOwnerMessage,
    YouAreSpectatorMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { room } from '../room.state.svelte';

/*
 * What the player is allowed to do in this room. Rights are only ever announced, never
 * revoked for the room they were granted in, so the clear that matters is roomScope's —
 * without it the next room would inherit whatever the last one handed out.
 */
export const roomRightsHandler = (): void => {
    listen(YouAreControllerMessage, data =>
        room.setControllerLevel(data.controllerLevel),
    );

    listen(YouAreNotControllerMessage, () =>
        room.setControllerLevel(RoomControllerLevelEnum.None),
    );

    listen(YouAreOwnerMessage, () => room.setOwner(true));

    listen(YouAreSpectatorMessage, () => room.setSpectator(true));

    listen(YouAreNotSpectatorMessage, () => room.setSpectator(false));
};
