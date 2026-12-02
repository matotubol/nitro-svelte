import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GuildMemberMgmtFailedMessageType = {
    guildId: number;
    reason: number;
};

export class GuildMemberMgmtFailedMessage implements IIncomingPacket<GuildMemberMgmtFailedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildMemberMgmtFailedMessageType {
        return {
            guildId: wrapper.readInt(),
            reason: wrapper.readInt(),
        };
    }
}
