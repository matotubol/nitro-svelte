import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildType,
    GuildMembershipStatus,
} from '@nitrodevco/nitro-api';

export type HabboGroupDetailsMessageType = {
    guildId: number;
    isGuild: boolean;
    guildType: GuildType;
    name: string;
    description: string;
    badgeCode: string;
    roomId: number;
    roomName: string;
    status: GuildMembershipStatus;
    memberCount: number;
    isFavourite: boolean;
    createdAt: string;
    isOwner: boolean;
    isAdmin: boolean;
    ownerName: string;
    openDetails: boolean;
    membersCanDecorate: boolean;
    pendingMemberCount: number;
    hasForum: boolean;
    memberLimit: number;
};

export class HabboGroupDetailsMessage implements IIncomingPacket<HabboGroupDetailsMessageType> {
    public parse(wrapper: IMessageDataWrapper): HabboGroupDetailsMessageType {
        return {
            guildId: wrapper.readInt(),
            isGuild: wrapper.readBoolean(),
            guildType: wrapper.readInt(),
            name: wrapper.readString(),
            description: wrapper.readString(),
            badgeCode: wrapper.readString(),
            roomId: wrapper.readInt(),
            roomName: wrapper.readString(),
            status: wrapper.readInt(),
            memberCount: wrapper.readInt(),
            isFavourite: wrapper.readBoolean(),
            createdAt: wrapper.readString(),
            isOwner: wrapper.readBoolean(),
            isAdmin: wrapper.readBoolean(),
            ownerName: wrapper.readString(),
            openDetails: wrapper.readBoolean(),
            membersCanDecorate: wrapper.readBoolean(),
            pendingMemberCount: wrapper.readInt(),
            hasForum: wrapper.readBoolean(),
            memberLimit: wrapper.readInt(),
        };
    }
}
