import type { IIncomingPacket } from '@nitrodevco/nitro-api';
export type TradingOtherNotAllowedEventMessageType = Record<string, never>;
export class TradingOtherNotAllowedEventMessage implements IIncomingPacket<TradingOtherNotAllowedEventMessageType> {
    public parse(): TradingOtherNotAllowedEventMessageType {
        return {};
    }
}
