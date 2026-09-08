import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
export type TradingOpenEventMessageType = {
    userId: number;
    userCanTrade: boolean;
    otherUserId: number;
    otherUserCanTrade: boolean;
};
export class TradingOpenEventMessage implements IIncomingPacket<TradingOpenEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradingOpenEventMessageType {
        return {
            userId: wrapper.readInt(),
            userCanTrade: wrapper.readInt() === 1,
            otherUserId: wrapper.readInt(),
            otherUserCanTrade: wrapper.readInt() === 1,
        };
    }
}
