import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
export type TradingAcceptEventMessageType = { userId: number; userAccepts: boolean };
export class TradingAcceptEventMessage implements IIncomingPacket<TradingAcceptEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradingAcceptEventMessageType {
        return { userId: wrapper.readInt(), userAccepts: wrapper.readInt() > 0 };
    }
}
