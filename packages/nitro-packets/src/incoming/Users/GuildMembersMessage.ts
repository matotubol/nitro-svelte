import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildMember,
    GuildMemberSearchType,
} from '@nitrodevco/nitro-api';
import { readGuildMember } from '../../codec/guilds/guildRecords';
import { readPacketList } from '../../codec/readPacketList';

export type GuildMembersMessageType = {
    guildId: number;
    name: string;
    roomId: number;
    badgeCode: string;
    totalEntries: number;
    members: GuildMember[];
    allowedToManage: boolean;
    pageSize: number;
    pageIndex: number;
    searchType: GuildMemberSearchType;
    nameFilter: string;
};

export class GuildMembersMessage implements IIncomingPacket<GuildMembersMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildMembersMessageType {
        return {
            guildId: wrapper.readInt(),
            name: wrapper.readString(),
            roomId: wrapper.readInt(),
            badgeCode: wrapper.readString(),
            totalEntries: wrapper.readInt(),
            members: readPacketList(wrapper, readGuildMember),
            allowedToManage: wrapper.readBoolean(),
            pageSize: wrapper.readInt(),
            pageIndex: wrapper.readInt(),
            searchType: wrapper.readInt(),
            nameFilter: wrapper.readString(),
        };
    }
}
