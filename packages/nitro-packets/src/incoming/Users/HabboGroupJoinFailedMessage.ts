import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type HabboGroupJoinFailedMessageType = {
    reason: number;
};

export class HabboGroupJoinFailedMessage implements IIncomingPacket<HabboGroupJoinFailedMessageType> {
    public parse(wrapper: IMessageDataWrapper): HabboGroupJoinFailedMessageType {
        return {
            reason: wrapper.readInt(),
        };
    }
}
