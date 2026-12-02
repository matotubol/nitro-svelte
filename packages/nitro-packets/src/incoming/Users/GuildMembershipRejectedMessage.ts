import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GuildMembershipRejectedMessageType = {
    guildId: number;
    playerId: number;
};

export class GuildMembershipRejectedMessage implements IIncomingPacket<GuildMembershipRejectedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildMembershipRejectedMessageType {
        return {
            guildId: wrapper.readInt(),
            playerId: wrapper.readInt(),
        };
    }
}
