import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type AcceptTradingComposerType = Record<string, never>;
export class AcceptTradingComposer implements IOutgoingPacket<AcceptTradingComposerType> {
    public compose(): number[] {
        return [];
    }
}
