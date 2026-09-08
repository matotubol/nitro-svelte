import type {
    IIncomingPacket,
    IMessageDataWrapper,
    TradingOpenFailureReason,
} from '@nitrodevco/nitro-api';
export type TradingOpenFailedEventMessageType = {
    reason: TradingOpenFailureReason;
    otherUserName: string;
};
export class TradingOpenFailedEventMessage implements IIncomingPacket<TradingOpenFailedEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradingOpenFailedEventMessageType {
        return { reason: wrapper.readInt(), otherUserName: wrapper.readString() };
    }
}
