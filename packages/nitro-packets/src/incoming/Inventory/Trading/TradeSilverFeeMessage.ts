import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
export type TradeSilverFeeMessageType = { silverFee: number };
export class TradeSilverFeeMessage implements IIncomingPacket<TradeSilverFeeMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradeSilverFeeMessageType {
        return { silverFee: wrapper.readInt() };
    }
}
