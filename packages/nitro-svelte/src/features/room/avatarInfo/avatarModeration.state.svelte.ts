import {
    RoomControllerLevelEnum,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
} from '@nitrodevco/nitro-api';
import {
    AssignRightsComposer,
    BanUserWithDurationComposer,
    KickUserComposer,
    MuteUserComposer,
    RemoveRightsComposer,
} from '@nitrodevco/nitro-packets';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '#base/features/room/room.state.svelte';
import { roomModeration } from '#base/features/room/roomModeration.state.svelte';
import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
import { user } from '#base/features/user/api';
import {
    avatarModerationPermissions,
    type AvatarModerationAction,
} from './avatarModerationPermissions';

export class AvatarModerationState {
    private currentPermissions = $derived.by(() => {
        const selected = roomSelection.selected;
        const unit =
            selected?.category === RoomObjectCategoryEnum.Unit
                ? roomUnits.unit(selected.objectId)
                : undefined;
        const metadata = roomModeration.current;
        return avatarModerationPermissions({
            active:
                room.isInRoom &&
                room.id !== undefined &&
                // Turbo currently requires room rights even for an everyone-kick room.
                (room.isOwner ||
                    room.controllerLevel >= RoomControllerLevelEnum.Guest) &&
                !!metadata &&
                unit?.userType === RoomObjectUserType.User,
            self: unit?.webId === user.userId,
            spectator: room.isSpectator,
            privateRoom: (metadata?.ownerId ?? 0) > 0,
            groupRoom: (metadata?.groupId ?? 0) > 0,
            owner: room.isOwner,
            controllerLevel: room.controllerLevel,
            targetControllerLevel: unit?.controllerLevel,
            settings: metadata?.moderation,
        });
    });

    permissions(): ReturnType<typeof avatarModerationPermissions> {
        return this.currentPermissions;
    }

    act(action: AvatarModerationAction, expectedObjectId: number): boolean {
        const selected = roomSelection.selected;
        const roomId = room.id;
        if (
            !selected ||
            selected.objectId !== expectedObjectId ||
            roomId === undefined ||
            !this.permissions()[action].enabled
        )
            return false;
        const target = roomUnits.unit(selected.objectId);
        if (!target) return false;
        const userId = target.webId;
        switch (action) {
            case 'kick':
                socket.send(new KickUserComposer({ userId }));
                break;
            case 'give_rights':
                socket.send(new AssignRightsComposer({ userId }));
                break;
            case 'remove_rights':
                socket.send(new RemoveRightsComposer({ userIds: [userId] }));
                break;
            case 'mute_2min':
            case 'mute_5min':
            case 'mute_10min':
                socket.send(
                    new MuteUserComposer({
                        userId,
                        roomId,
                        durationInMinutes:
                            action === 'mute_2min'
                                ? 2
                                : action === 'mute_5min'
                                  ? 5
                                  : 10,
                    }),
                );
                break;
            case 'ban_hour':
            case 'ban_day':
            case 'perm_ban':
                socket.send(
                    new BanUserWithDurationComposer({
                        userId,
                        roomId,
                        banType:
                            action === 'ban_hour'
                                ? 'RWUAM_BAN_USER_HOUR'
                                : action === 'ban_day'
                                  ? 'RWUAM_BAN_USER_DAY'
                                  : 'RWUAM_BAN_USER_PERM',
                    }),
                );
                break;
        }
        return true;
    }
}

export const avatarModeration = new AvatarModerationState();
