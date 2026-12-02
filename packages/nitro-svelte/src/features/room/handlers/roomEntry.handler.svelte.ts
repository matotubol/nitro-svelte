import {
    CantConnectMessage,
    DoorbellMessage,
    FlatAccessDeniedMessage,
    FlatAccessibleMessage,
    GenericErrorCode,
    GenericErrorMessage,
    GetGuestRoomResultMessage,
    RoomEntryInfoMessage,
    RoomForwardMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { room } from '../room.state.svelte';
import { roomEntry } from '../roomEntry.state.svelte';

/*
 * The door: getting in, and letting others in. Registered by MainView for the whole
 * session — a forward into a locked room, and the bell of a room we hold rights in,
 * both arrive whatever windows are open.
 *
 * Door packets carry an empty username when they are about OUR attempt and a name when
 * they are about somebody else's, which is the only thing that tells the two halves of
 * the doorbell apart.
 */
export const roomEntryHandler = (): void => {
    // a forward is the server steering us somewhere: fetch the room first, so the door
    // mode is known before we try to walk in
    listen(RoomForwardMessage, data =>
        roomEntry.requestRoomInfo(data.roomId, 'forward'),
    );

    listen(GetGuestRoomResultMessage, data => {
        room.setEntrySettings(
            data.roomInfo.roomId,
            data.roomInfo.doorMode,
            data.roomInfo.allowPets,
        );
        if (!data.roomForward) return;

        const info = data.roomInfo;

        // the wire shape stops here: visit() takes an app-local target
        roomEntry.visit({
            roomId: info.roomId,
            name: info.name,
            ownerId: info.ownerId,
            doorMode: info.doorMode,
        });
    });

    // we are in: the prompt is spent, and the knocks belonged to the room we just left
    listen(RoomEntryInfoMessage, () => {
        roomEntry.clearDoor();
        roomEntry.clearKnocks();
    });

    listen(DoorbellMessage, data => {
        if (data.username.length) {
            roomEntry.addKnock(data.username);

            return;
        }

        // our attempt stalled at the door: the prompt replaces the entering veil
        room.cancelEntry();
        roomEntry.setDoorPhase('waiting');
    });

    listen(FlatAccessibleMessage, data => {
        if (data.username.length) {
            roomEntry.removeKnock(data.username);

            return;
        }

        // accepted: RoomEntryInfoMessage follows, but the prompt goes now
        roomEntry.clearDoor();
    });

    listen(FlatAccessDeniedMessage, data => {
        if (data.username.length) {
            roomEntry.removeKnock(data.username);

            return;
        }

        room.cancelEntry();
        roomEntry.setDoorPhase('noAnswer');
    });

    listen(CantConnectMessage, () => {
        room.cancelEntry();
        roomEntry.setDoorPhase('unavailable');
    });

    // a wrong password comes back as a generic error, not a door packet
    listen(GenericErrorMessage, data => {
        if (data.errorCode !== GenericErrorCode.InvalidPassword) return;

        room.cancelEntry();
        roomEntry.setDoorPhase('wrongPassword');
    });
};
