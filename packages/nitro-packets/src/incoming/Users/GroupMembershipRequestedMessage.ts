import type {
    IIncomingPacket,
    IMessageDataWrapper,
    GuildMember,
} from '@nitrodevco/nitro-api';
import { readGuildMember } from '../../codec/guilds/guildRecords';

export type GroupMembershipRequestedMessageType = {
    guildId: number;
    member: GuildMember;
};

export class GroupMembershipRequestedMessage implements IIncomingPacket<GroupMembershipRequestedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GroupMembershipRequestedMessageType {
        return {
            guildId: wrapper.readInt(),
            member: readGuildMember(wrapper),
        };
    }
}
