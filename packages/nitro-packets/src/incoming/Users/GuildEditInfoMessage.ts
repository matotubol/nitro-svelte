import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildType,
    GuildRightsLevel,
    GuildBadgePart,
} from '@nitrodevco/nitro-api';
import { readGuildRoom, readGuildBadgePart } from '../../codec/guilds/guildRecords';
import { readPacketList } from '../../codec/readPacketList';

export type GuildEditInfoMessageType = {
    ownedRooms: ReturnType<typeof readGuildRoom>[];
    isOwner: boolean;
    guildId: number;
    name: string;
    description: string;
    roomId: number;
    primaryColorId: number;
    secondaryColorId: number;
    guildType: GuildType;
    rightsLevel: GuildRightsLevel;
    locked: boolean;
    lockReason: string;
    badgeParts: GuildBadgePart[];
    badgeCode: string;
    memberCount: number;
};

export class GuildEditInfoMessage implements IIncomingPacket<GuildEditInfoMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildEditInfoMessageType {
        return {
            ownedRooms: readPacketList(wrapper, readGuildRoom),
            isOwner: wrapper.readBoolean(),
            guildId: wrapper.readInt(),
            name: wrapper.readString(),
            description: wrapper.readString(),
            roomId: wrapper.readInt(),
            primaryColorId: wrapper.readInt(),
            secondaryColorId: wrapper.readInt(),
            guildType: wrapper.readInt(),
            rightsLevel: wrapper.readInt(),
            locked: wrapper.readBoolean(),
            lockReason: wrapper.readString(),
            badgeParts: readPacketList(wrapper, readGuildBadgePart),
            badgeCode: wrapper.readString(),
            memberCount: wrapper.readInt(),
        };
    }
}
