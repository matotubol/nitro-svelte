import {
    NoSuchFlatEventMessage,
    RoomSettingsDataEventMessage,
    RoomSettingsSavedEventMessage,
    RoomSettingsSaveErrorEventMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/core/net/listen.svelte';

import { navigator } from './navigator.state.svelte';
import { toNavigatorRoomSettings } from './navigatorRoomSettings';

/*
 * The owner's settings form. Registered by NavigatorView rather than by the dialog: the
 * form ARRIVES as a packet — requesting it is what opens the dialog — so the listener has
 * to be live before there is anything to mount.
 */
export const navigatorRoomSettingsHandler = (): void => {
    listen(RoomSettingsDataEventMessage, data =>
        navigator.setRoomSettings(toNavigatorRoomSettings(data)),
    );

    listen(RoomSettingsSavedEventMessage, () => navigator.closeRoomSettings());

    // the room went away under the form — there is nothing left to edit
    listen(NoSuchFlatEventMessage, () => navigator.closeRoomSettings());

    listen(RoomSettingsSaveErrorEventMessage, data =>
        navigator.setRoomSettingsError(data.errorCode),
    );
};
