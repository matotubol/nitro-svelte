import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildMember,
} from '@nitrodevco/nitro-api';
import { readGuildMember } from '../../codec/guilds/guildRecords';

export type GuildMembershipUpdatedMessageType = {
    guildId: number;
    member: GuildMember;
};

export class GuildMembershipUpdatedMessage implements IIncomingPacket<GuildMembershipUpdatedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildMembershipUpdatedMessageType {
        return {
            guildId: wrapper.readInt(),
            member: readGuildMember(wrapper),
        };
    }
}
