import type { IIncomingPacket } from '@nitrodevco/nitro-api';
export type TradingCompletedEventMessageType = Record<string, never>;
export class TradingCompletedEventMessage implements IIncomingPacket<TradingCompletedEventMessageType> {
    public parse(): TradingCompletedEventMessageType {
        return {};
    }
}
