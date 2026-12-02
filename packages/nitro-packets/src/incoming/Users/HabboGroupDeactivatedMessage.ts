import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type HabboGroupDeactivatedMessageType = {
    guildId: number;
};

export class HabboGroupDeactivatedMessage implements IIncomingPacket<HabboGroupDeactivatedMessageType> {
    public parse(wrapper: IMessageDataWrapper): HabboGroupDeactivatedMessageType {
        return {
            guildId: wrapper.readInt(),
        };
    }
}
