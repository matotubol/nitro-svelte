import {
    RoomSettingsDataEventMessage,
    BannedUsersFromRoomEventMessage,
    UserUnbannedFromRoomEventMessage,
    RoomSettingsSavedEventMessage,
    RoomSettingsSaveErrorEventMessage,
    RoomSettingsErrorEventMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { roomSettings } from '../settings/roomSettings.state.svelte';
import { toRoomSettings } from '../settings/roomSettings';

export const roomSettingsHandler = (): void => {
    listen(BannedUsersFromRoomEventMessage, data =>
        roomSettings.setBannedUsers(data.roomId, data.bannedUsers),
    );
    listen(UserUnbannedFromRoomEventMessage, data =>
        roomSettings.userUnbanned(data.roomId, data.userId),
    );
    listen(RoomSettingsDataEventMessage, data =>
        roomSettings.setRoomSettings(toRoomSettings(data)),
    );
    listen(RoomSettingsSavedEventMessage, data => roomSettings.saved(data.roomId));
    listen(RoomSettingsSaveErrorEventMessage, data =>
        roomSettings.setRoomSettingsError(data.errorCode, data.roomId),
    );
    listen(RoomSettingsErrorEventMessage, () => roomSettings.setRoomSettingsError(2));
};
