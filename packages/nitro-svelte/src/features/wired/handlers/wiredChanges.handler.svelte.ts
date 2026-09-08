import {
    WiredProgramChangedMessage,
    WiredSaveResultMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { wired } from '../wired.state.svelte';

/*
 * The two wired packets that arrive without being asked for, so they are registered by
 * app/session/registerSession.svelte for the session rather than by the band: a save's answer can
 * land after the author closed the band, and somebody else's save (D-W19) must be on
 * record before the band is reopened over a version that has moved on.
 */
export const wiredChangesHandler = (): void => {
    listen(WiredSaveResultMessage, data => {
        wired.setSaveResult(
            data.programId,
            data.version,
            data.result,
            data.refusalNodeKeys.map((nodeKey, index) => ({
                nodeKey,
                message: data.refusalMessages[index] ?? '',
            })),
        );
    });

    listen(WiredProgramChangedMessage, data => {
        wired.setProgramChanged(
            data.programId,
            data.version,
            data.byPlayerId,
            data.byName,
        );
    });
};
