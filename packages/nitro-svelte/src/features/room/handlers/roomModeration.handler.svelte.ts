import {
    GetGuestRoomResultMessage,
    RoomEntryInfoMessage,
    RoomInfoUpdatedMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { room } from '../room.state.svelte';
import { roomEntry } from '../roomEntry.state.svelte';
import { roomModeration } from '../roomModeration.state.svelte';

export const roomModerationHandler = (): void => {
    // Normal navigator entry does not fetch a room preview. Request fresh facts
    // for every visit, including rooms whose preview was cached before entry.
    listen(RoomEntryInfoMessage, data => {
        if (data.roomId === room.id) roomEntry.requestRoomInfo(data.roomId, 'entered');
    });
    listen(RoomInfoUpdatedMessage, data => {
        if (data.roomId === room.id) roomEntry.requestRoomInfo(data.roomId, 'entered');
    });
    listen(GetGuestRoomResultMessage, data => {
        roomModeration.setRoomMetadata(data.roomInfo.roomId, {
            ownerId: data.roomInfo.ownerId,
            tradeType: data.roomInfo.tradeType,
            groupId: data.roomInfo.groupId,
            moderation: data.moderation,
            canMute: data.canMute,
            isGroupMember: data.isGroupMember,
        });
    });
};
