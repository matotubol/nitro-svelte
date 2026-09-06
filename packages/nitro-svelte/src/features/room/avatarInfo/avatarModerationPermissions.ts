import {
    RoomControllerLevelEnum,
    RoomModerationType,
    type IRoomModerationSettings,
} from '@nitrodevco/nitro-api';

export type AvatarModerationAction =
    | 'kick'
    | 'mute_2min'
    | 'mute_5min'
    | 'mute_10min'
    | 'ban_hour'
    | 'ban_day'
    | 'perm_ban'
    | 'give_rights'
    | 'remove_rights';
export interface AvatarModerationContext {
    active: boolean;
    self: boolean;
    spectator: boolean;
    privateRoom: boolean;
    groupRoom: boolean;
    owner: boolean;
    controllerLevel: number;
    targetControllerLevel: number | undefined;
    settings: IRoomModerationSettings | undefined;
}

/** InfoStandWidgetHandler moderation levels; room rights also honor the server's group-room restriction. */
export function avatarModerationPermissions(
    context: AvatarModerationContext,
): Record<AvatarModerationAction, { visible: boolean; enabled: boolean }> {
    const peer =
        context.active &&
        !context.self &&
        !context.spectator &&
        context.privateRoom &&
        context.targetControllerLevel !== undefined;
    const protectedTarget =
        context.targetControllerLevel === undefined ||
        context.targetControllerLevel >= RoomControllerLevelEnum.RoomOwner;
    const level = context.owner
        ? RoomControllerLevelEnum.RoomOwner
        : context.controllerLevel;
    const withRights =
        level === RoomControllerLevelEnum.Guest ||
        level >= RoomControllerLevelEnum.RoomOwner;
    const withGroupRights =
        context.groupRoom && level >= RoomControllerLevelEnum.GuildAdmin;
    const permitted = (setting: number | undefined, kick = false): boolean => {
        if (!peer || protectedTarget || setting === undefined) return false;
        if (kick && setting === RoomModerationType.All) return true;
        if (setting === RoomModerationType.Rights) return withRights;
        if (setting === RoomModerationType.GroupRights) return withGroupRights;
        if (setting === RoomModerationType.RightsOrGroup)
            return withRights || withGroupRights;
        return level >= RoomControllerLevelEnum.RoomOwner;
    };
    const permission = (allowed: boolean) => ({ visible: allowed, enabled: allowed });
    const mute = permitted(context.settings?.whoCanMute);
    const ban = permitted(context.settings?.whoCanBan);
    return {
        kick: permission(permitted(context.settings?.whoCanKick, true)),
        mute_2min: permission(mute),
        mute_5min: permission(mute),
        mute_10min: permission(mute),
        ban_hour: permission(ban),
        ban_day: permission(ban),
        perm_ban: permission(ban),
        give_rights: permission(
            peer &&
                context.owner &&
                !context.groupRoom &&
                context.targetControllerLevel === RoomControllerLevelEnum.None,
        ),
        remove_rights: permission(
            peer &&
                context.owner &&
                !context.groupRoom &&
                context.targetControllerLevel === RoomControllerLevelEnum.Guest,
        ),
    };
}
