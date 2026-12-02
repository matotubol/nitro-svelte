import type {
    GuildBadgePart,
    GuildInfo,
    GuildMember,
    IMessageDataWrapper,
} from '@nitrodevco/nitro-api';

export const readGuildBadgePart = (wrapper: IMessageDataWrapper): GuildBadgePart => ({
    partId: wrapper.readInt(),
    colorId: wrapper.readInt(),
    position: wrapper.readInt(),
});

export const writeGuildBadgeParts = (parts: readonly GuildBadgePart[]): number[] => [
    // The editor sends an int array. Server replies count whole layer records.
    parts.length * 3,
    ...parts.flatMap(part => [part.partId, part.colorId, part.position]),
];

export const readGuildInfo = (wrapper: IMessageDataWrapper): GuildInfo => ({
    groupId: wrapper.readInt(),
    groupName: wrapper.readString(),
    badgeCode: wrapper.readString(),
    primaryColor: wrapper.readString(),
    secondaryColor: wrapper.readString(),
    favourite: wrapper.readBoolean(),
    ownerId: wrapper.readInt(),
    hasForum: wrapper.readBoolean(),
});

export const readGuildMember = (wrapper: IMessageDataWrapper): GuildMember => ({
    rank: wrapper.readInt(),
    playerId: wrapper.readInt(),
    playerName: wrapper.readString(),
    figure: wrapper.readString(),
    memberSince: wrapper.readString(),
});

export const readGuildRoom = (wrapper: IMessageDataWrapper) => ({
    roomId: wrapper.readInt(),
    name: wrapper.readString(),
    hasControllers: wrapper.readBoolean(),
});
