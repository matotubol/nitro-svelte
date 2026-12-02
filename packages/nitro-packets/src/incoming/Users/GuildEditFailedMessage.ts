import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type GuildEditFailedMessageType = {
    reason: number;
};

export class GuildEditFailedMessage implements IIncomingPacket<GuildEditFailedMessageType> {
    public parse(wrapper: IMessageDataWrapper): GuildEditFailedMessageType {
        return {
            reason: wrapper.readInt(),
        };
    }
}
