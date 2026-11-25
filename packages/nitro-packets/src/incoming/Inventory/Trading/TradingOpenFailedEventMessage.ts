import type {
    IIncomingPacket,
    IMessageDataWrapper,
    TradingOpenFailureReason,
} from '@nitrodevco/nitro-api';
export type TradingOpenFailedEventMessageType = {
    requestId: string;
    reason: TradingOpenFailureReason;
    otherUserName: string;
};
export class TradingOpenFailedEventMessage implements IIncomingPacket<TradingOpenFailedEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradingOpenFailedEventMessageType {
        return {
            requestId: wrapper.readString(),
            reason: wrapper.readInt(),
            otherUserName: wrapper.readString(),
        };
    }
}
