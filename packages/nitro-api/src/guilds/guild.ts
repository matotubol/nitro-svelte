export enum GuildType {
    Regular = 0,
    Exclusive = 1,
    Private = 2,
    Large = 3,
    Open = 4,
}

export enum GuildRightsLevel {
    Owner = 0,
    Admins = 1,
    Members = 2,
}

export enum GuildMemberRank {
    Owner = 0,
    Admin = 1,
    Member = 2,
    Requested = 3,
    Blocked = 4,
}

export enum GuildForumList {
    MostActive = 0,
    MostViewed = 1,
    MyForums = 2,
}

export enum GuildForumPermission {
    Everybody = 0,
    Members = 1,
    Admins = 2,
    Owner = 3,
}

export enum GuildForumState {
    Normal = 0,
    Restored = 1,
    HiddenByAdmin = 10,
    HiddenByStaff = 20,
}

export enum GuildMemberSearchType {
    All = 0,
    Admins = 1,
    Pending = 2,
    Blocked = 3,
}

export enum GuildMembershipStatus {
    None = -1,
    NotMember = 0,
    Member = 1,
    Pending = 2,
}

export type GuildBadgePart = {
    readonly partId: number;
    readonly colorId: number;
    readonly position: number;
};

export type GuildInfo = {
    groupId: number;
    groupName: string;
    badgeCode: string;
    primaryColor: string;
    secondaryColor: string;
    favourite: boolean;
    ownerId: number;
    hasForum: boolean;
};

export type GuildMember = {
    rank: GuildMemberRank;
    playerId: number;
    playerName: string;
    figure: string;
    memberSince: string;
};
