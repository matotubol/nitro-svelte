import type {
    IIncomingPacket,
    IMessageDataWrapper,
    TradingCloseReason,
} from '@nitrodevco/nitro-api';
export type TradingCloseEventMessageType = {
    userId: number;
    reason: TradingCloseReason;
};
export class TradingCloseEventMessage implements IIncomingPacket<TradingCloseEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradingCloseEventMessageType {
        return { userId: wrapper.readInt(), reason: wrapper.readInt() };
    }
}
