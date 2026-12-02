import {
    GuildMemberRank,
    GuildMembershipStatus,
    GuildType,
    type GuildMember,
} from '@nitrodevco/nitro-api';
import type { HabboGroupDetailsMessageType } from '@nitrodevco/nitro-packets';

export type MembershipChange = 'join' | 'leave' | 'favourite' | 'unfavourite';

export function confirmsMembershipChange(
    group: HabboGroupDetailsMessageType,
    change: MembershipChange,
): boolean {
    switch (change) {
        case 'join':
            return (
                group.status === GuildMembershipStatus.Member ||
                group.status === GuildMembershipStatus.Pending
            );
        case 'leave':
            return group.status === GuildMembershipStatus.NotMember;
        case 'favourite':
            return group.isFavourite;
        case 'unfavourite':
            return !group.isFavourite;
    }
}

export function canJoinGroup(group: HabboGroupDetailsMessageType) {
    return (
        group.status === GuildMembershipStatus.NotMember &&
        [GuildType.Regular, GuildType.Open, GuildType.Exclusive].includes(
            group.guildType,
        )
    );
}

export type MemberAction =
    'approve' | 'reject' | 'promote' | 'demote' | 'kick' | 'block' | 'unblock';

export function memberActions(
    member: GuildMember,
    viewerId: number,
    canManage: boolean,
    owner: boolean,
): MemberAction[] {
    if (!canManage || member.playerId === viewerId) return [];
    switch (member.rank) {
        case GuildMemberRank.Owner:
            return [];
        case GuildMemberRank.Admin:
            return owner ? ['demote', 'kick', 'block'] : [];
        case GuildMemberRank.Member:
            return owner ? ['promote', 'kick', 'block'] : ['kick', 'block'];
        case GuildMemberRank.Requested:
            return ['approve', 'reject'];
        case GuildMemberRank.Blocked:
            return ['unblock'];
    }
}
