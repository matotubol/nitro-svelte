import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GuildMemberFurniCountInHQMessageType = {
    playerId: number;
    furniCount: number;
    guildId?: number;
};

export class GuildMemberFurniCountInHQMessage implements IIncomingPacket<GuildMemberFurniCountInHQMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildMemberFurniCountInHQMessageType {
        return {
            playerId: wrapper.readInt(),
            furniCount: wrapper.readInt(),
            ...(wrapper.bytesAvailable ? { guildId: wrapper.readInt() } : {}),
        };
    }
}
