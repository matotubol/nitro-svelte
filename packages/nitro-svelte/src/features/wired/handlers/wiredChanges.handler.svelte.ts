import {
    AccountPreferencesEventMessage,
    WiredPermissionsMessage,
    WiredProgramChangedMessage,
    WiredSaveResultMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { wired } from '../wired.state.svelte';

/*
 * Preferences and room permissions arrive while the editor is closed. Program
 * changes and save results also outlive the window that initiated the edit.
 */
export const wiredChangesHandler = (): void => {
    listen(AccountPreferencesEventMessage, data =>
        wired.setMenuButtonEnabled(data.wiredMenuButton),
    );
    listen(WiredPermissionsMessage, data => wired.setRoomReadPermission(data.canRead));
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
