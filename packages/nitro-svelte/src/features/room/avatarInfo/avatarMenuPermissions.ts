import type { FriendshipStatus } from '#base/features/friends/api';

/** ownAvatarMenu.xml signs_grid order; IDs are passed unchanged by AS3. */
export const AVATAR_MENU_SIGN_IDS = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 15, 14, 17, 16,
] as const;
export type AvatarMenuSignId = (typeof AVATAR_MENU_SIGN_IDS)[number];
export type AvatarMenuAction =
    | 'open_profile'
    | 'decorate'
    | 'change_looks'
    | '67'
    | `sign_${AvatarMenuSignId}`
    | 'whisper'
    | 'friend'
    | 'respect'
    | 'replenish_respect'
    | 'trade'
    | 'relationship_heart'
    | 'relationship_smile'
    | 'relationship_bobba'
    | 'no_relationship'
    | 'ignore'
    | 'unignore'
    | 'wave'
    | 'laugh'
    | 'blow'
    | 'idle'
    | 'sit'
    | 'stand'
    | 'dance'
    | 'dance_stop'
    | 'dance_1'
    | 'dance_2'
    | 'dance_3'
    | 'dance_4';

export type AvatarMenuContext = {
    active: boolean;
    self: boolean;
    spectator: boolean;
    clubLevel: number;
    effect: number;
    dancing: boolean;
    posture: string;
    canStandUp: boolean;
    sittingEnabled: boolean;
    signsEnabled?: boolean;
    sixSevenEnabled?: boolean;
    ignored?: boolean;
    blocked?: boolean;
    canRequestFriend?: boolean;
    canDecorate?: boolean;
    respectLeft?: number;
    respectUnlimited?: boolean;
    respectCanRefill?: boolean;
    respectBusy?: boolean;
    canTrade?: boolean;
    relationshipsEnabled?: boolean;
    friendship?: FriendshipStatus;
};

/** OwnAvatarMenuView modes 0/1/3; unavailable social subsystems have no rows. */
export function avatarMenuPermissions(
    context: AvatarMenuContext,
): Record<AvatarMenuAction, { visible: boolean; enabled: boolean }> {
    const own = context.active && context.self && !context.spectator;
    const target = context.active && !context.self && !context.spectator;
    const peer = target && !context.blocked;
    const relationship =
        peer &&
        context.friendship === 'friends' &&
        context.relationshipsEnabled === true;
    const swimming = [29, 30, 185].includes(context.effect);
    const expressions =
        own && !swimming && context.effect === 0 && context.clubLevel >= 1;
    const row = (visible: boolean, enabled = true) => ({
        visible,
        enabled: visible && enabled,
    });
    return {
        open_profile: row(target && context.blocked === true),
        change_looks: row(own),
        decorate: row(own && context.clubLevel > 0 && context.canDecorate === true),
        ...(Object.fromEntries(
            AVATAR_MENU_SIGN_IDS.map(id => [
                `sign_${id}`,
                row(own && context.signsEnabled === true),
            ]),
        ) as Record<`sign_${AvatarMenuSignId}`, ReturnType<typeof row>>),
        whisper: row(peer),
        friend: row(
            peer &&
                !context.ignored &&
                context.friendship === 'available' &&
                context.canRequestFriend !== false,
        ),
        respect: row(
            peer &&
                !context.ignored &&
                (context.respectUnlimited === true || (context.respectLeft ?? 0) > 0),
            !context.respectBusy,
        ),
        replenish_respect: row(
            peer &&
                !context.ignored &&
                context.respectCanRefill === true &&
                !context.respectUnlimited,
            !context.respectBusy,
        ),
        trade: row(peer && context.canTrade === true),
        relationship_heart: row(relationship),
        relationship_smile: row(relationship),
        relationship_bobba: row(relationship),
        no_relationship: row(relationship),
        ignore: row(
            context.active && !context.self && !context.blocked && !context.ignored,
        ),
        unignore: row(
            context.active &&
                !context.self &&
                !context.blocked &&
                context.ignored === true,
        ),
        wave: row(own, !swimming),
        '67': row(own && context.sixSevenEnabled === true, expressions),
        laugh: row(own, expressions),
        blow: row(own, expressions),
        idle: row(own),
        sit: row(
            own && context.sittingEnabled && !swimming && context.posture === 'std',
        ),
        stand: row(own && context.sittingEnabled && !swimming && context.canStandUp),
        dance: row(
            own && context.clubLevel === 0 && !context.dancing,
            context.effect === 0,
        ),
        dance_stop: row(
            own && (context.clubLevel > 0 || context.dancing),
            context.dancing,
        ),
        dance_1: row(own && context.clubLevel > 0, context.effect === 0),
        dance_2: row(own && context.clubLevel > 0, context.effect === 0),
        dance_3: row(own && context.clubLevel > 0, context.effect === 0),
        dance_4: row(own && context.clubLevel > 0, context.effect === 0),
    };
}
