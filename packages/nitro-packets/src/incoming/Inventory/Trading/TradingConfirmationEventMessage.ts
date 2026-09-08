import type { IIncomingPacket } from '@nitrodevco/nitro-api';
export type TradingConfirmationEventMessageType = Record<string, never>;
export class TradingConfirmationEventMessage implements IIncomingPacket<TradingConfirmationEventMessageType> {
    public parse(): TradingConfirmationEventMessageType {
        return {};
    }
}
