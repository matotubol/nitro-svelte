import type { IIncomingPacket } from '@nitrodevco/nitro-api';
export type TradingYouAreNotAllowedEventMessageType = Record<string, never>;
export class TradingYouAreNotAllowedEventMessage implements IIncomingPacket<TradingYouAreNotAllowedEventMessageType> {
    public parse(): TradingYouAreNotAllowedEventMessageType {
        return {};
    }
}
