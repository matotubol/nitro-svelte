import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildInfo,
} from '@nitrodevco/nitro-api';
import { readGuildInfo } from '../../codec/guilds/guildRecords';
import { readPacketList } from '../../codec/readPacketList';

export type GuildMembershipsMessageType = {
    guilds: GuildInfo[];
    requestId?: string;
};

export class GuildMembershipsMessage implements IIncomingPacket<GuildMembershipsMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildMembershipsMessageType {
        return {
            guilds: readPacketList(wrapper, readGuildInfo),
            ...(wrapper.bytesAvailable ? { requestId: wrapper.readString() } : {}),
        };
    }
}
