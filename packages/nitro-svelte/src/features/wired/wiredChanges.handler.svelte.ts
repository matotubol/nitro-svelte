import {
    WiredProgramChangedMessage,
    WiredSaveResultMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/core/net/listen.svelte';

import { wired } from './wired.state.svelte';

/*
 * The two wired packets that arrive without being asked for, so they are registered by
 * features/background.svelte for the session rather than by the rail: a save's answer can
 * land after the author closed the panel, and somebody else's save (D-W19) must be on
 * record before the rail is reopened over a version that has moved on.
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
        wired.setProgramChanged(data.programId, data.version, data.byName);
    });
};
