import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GuildCreatedMessageType = {
    roomId: number;
    guildId: number;
};

export class GuildCreatedMessage implements IIncomingPacket<GuildCreatedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildCreatedMessageType {
        return {
            roomId: wrapper.readInt(),
            guildId: wrapper.readInt(),
        };
    }
}
