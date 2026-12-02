import type { IVector3D } from '@nitrodevco/nitro-api';
import {
    AvatarGenderType,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
    RoomObjectVariableEnum,
} from '@nitrodevco/nitro-api';
import type { ChatBody } from '@nitrodevco/nitro-packets';
import {
    ChatMessage,
    GetGuestRoomResultMessage,
    RemainingMutePeriodMessage,
    ShoutMessage,
    RespectNotificationMessage,
    WhisperMessage,
} from '@nitrodevco/nitro-packets';

import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { listen } from '#base/runtime/net/listen.svelte';
import { room } from '#base/features/room/room.state.svelte';
import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
import { isPlayerBlocked, user } from '#base/features/user/api';

import type { ChatKind, ChatLocation } from '../chat/chat.state.svelte';
import { chat } from '../chat/chat.state.svelte';
import { GENERIC_CHAT_STYLE_ID } from '../chat/chatStyles';

/*
 * The chat packet bridge. A line becomes a bubble AND drives the two avatar animations
 * it implies: the mouth (FigureTalk, which AvatarLogic keeps moving for `numberOfWords`
 * seconds) and the emotion the server derived from the text.
 */

/** `.trim().split()` on an empty string yields [''], so the || 1 is load-bearing. */
const wordCount = (text: string): number =>
    text.trim().split(/\s+/).filter(Boolean).length || 1;

/** Copied, not referenced: the handle's vector keeps moving as the avatar walks. */
const snapshotLocation = (location: IVector3D | undefined): ChatLocation | undefined =>
    location ? { x: location.x, y: location.y, z: location.z } : undefined;

const handleChat = (body: ChatBody, kind: ChatKind): void => {
    const stage = room.stage;
    const unit = roomUnits.unit(body.objectId);

    if (
        unit?.userType === RoomObjectUserType.User &&
        (user.ignoredUserIds.includes(unit.webId) || isPlayerBlocked(unit.webId))
    )
        return;

    if (stage) {
        stage.update.updateUserAction(
            body.objectId,
            RoomObjectVariableEnum.FigureTalk,
            wordCount(body.text),
        );

        if (body.gesture > 0)
            stage.update.updateUserGesture(body.objectId, body.gesture);
    }

    chat.addEntry({
        objectId: body.objectId,
        name: unit?.name ?? '',
        figure: unit?.figure ?? '',
        gender: unit?.gender || AvatarGenderType.Unisex,
        userType: unit?.userType ?? RoomObjectUserType.None,
        text: body.text,
        styleId: body.styleId,
        kind,
        // looked up fresh: a handle is only valid for the tick it was fetched in
        location: snapshotLocation(
            stage?.objects.get(RoomObjectCategoryEnum.Unit, body.objectId)?.location,
        ),
    });
};

/*
 * All three carry the same body on the wire and differ only in how the bubble is drawn:
 * a shout is bold, a whisper italic, and the server sends a whisper to the two players
 * it concerns rather than the room.
 */
export const chatHandler = (): void => {
    listen(GetGuestRoomResultMessage, data => {
        chat.setRoomSettings(data.roomInfo.roomId, data.chat);
        if (data.enterRoom || data.roomInfo.roomId === room.id)
            chat.enterHistoryRoom(data.roomInfo.roomId, data.roomInfo.name);
    });

    listen(RespectNotificationMessage, data => {
        const unit = roomUnits.all.find(
            item =>
                item.webId === data.userId && item.userType === RoomObjectUserType.User,
        );
        if (!unit || isPlayerBlocked(unit.webId)) return;
        chat.addEntry({
            objectId: unit.objectId,
            name: unit.name,
            figure: unit.figure,
            gender: unit.gender,
            userType: unit.userType,
            text: i18n.t('widgets.chatbubble.respect', '', {
                username: unit.name,
            }),
            styleId: GENERIC_CHAT_STYLE_ID,
            kind: 'respect',
            location: snapshotLocation(
                room.stage?.objects.get(RoomObjectCategoryEnum.Unit, unit.objectId)
                    ?.location,
            ),
        });
    });

    listen(ChatMessage, data => handleChat(data, 'talk'));

    listen(RemainingMutePeriodMessage, ({ secondsRemaining }) => {
        const objectId = roomUnits.ownObjectId;
        if (objectId === undefined || secondsRemaining <= 0) return;
        chat.addEntry({
            objectId,
            name: '',
            figure: '',
            gender: AvatarGenderType.Unisex,
            userType: RoomObjectUserType.User,
            text: i18n.t(
                'widget.chatbubble.mutetime',
                'You are muted! The mute will expire in %hours% hours, %minutes% minutes and %seconds% seconds.',
                {
                    hours: String(Math.floor(secondsRemaining / 3600)),
                    minutes: String(Math.floor(secondsRemaining / 60) % 60),
                    seconds: String(secondsRemaining % 60),
                },
            ),
            styleId: GENERIC_CHAT_STYLE_ID,
            kind: 'mute',
            location: snapshotLocation(
                room.stage?.objects.get(RoomObjectCategoryEnum.Unit, objectId)
                    ?.location,
            ),
        });
    });

    listen(ShoutMessage, data => handleChat(data, 'shout'));

    listen(WhisperMessage, data => handleChat(data, 'whisper'));
};
