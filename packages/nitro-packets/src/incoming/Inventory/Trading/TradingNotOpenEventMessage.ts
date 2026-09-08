import type { IIncomingPacket } from '@nitrodevco/nitro-api';
export type TradingNotOpenEventMessageType = Record<string, never>;
export class TradingNotOpenEventMessage implements IIncomingPacket<TradingNotOpenEventMessageType> {
    public parse(): TradingNotOpenEventMessageType {
        return {};
    }
}
