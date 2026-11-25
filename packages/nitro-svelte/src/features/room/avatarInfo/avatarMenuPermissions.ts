/** ownAvatarMenu.xml signs_grid order; IDs are passed unchanged by AS3. */
export const AVATAR_MENU_SIGN_IDS = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0, 13, 15, 14, 17, 16,
] as const;
export type AvatarMenuSignId = (typeof AVATAR_MENU_SIGN_IDS)[number];
export type AvatarMenuAction =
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
    respectLeft?: number;
    respectUnlimited?: boolean;
    respectCanRefill?: boolean;
    respectBusy?: boolean;
    canTrade?: boolean;
    relationshipsEnabled?: boolean;
    friendship?: 'loading' | 'available' | 'pending' | 'incoming' | 'friends';
};

/** OwnAvatarMenuView modes 0/1/3; unavailable social subsystems have no rows. */
export function avatarMenuPermissions(
    context: AvatarMenuContext,
): Record<AvatarMenuAction, { visible: boolean; enabled: boolean }> {
    const own = context.active && context.self && !context.spectator;
    const peer = context.active && !context.self && !context.spectator;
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
        change_looks: row(own),
        ...(Object.fromEntries(
            AVATAR_MENU_SIGN_IDS.map(id => [
                `sign_${id}`,
                row(own && context.signsEnabled === true),
            ]),
        ) as Record<`sign_${AvatarMenuSignId}`, ReturnType<typeof row>>),
        whisper: row(context.active && !context.self && !context.spectator),
        friend: row(
            peer && !context.ignored && context.friendship !== 'friends',
            context.friendship === 'available',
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
        ignore: row(context.active && !context.self && !context.ignored),
        unignore: row(context.active && !context.self && context.ignored === true),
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
