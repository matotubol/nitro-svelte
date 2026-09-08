import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type ConfirmAcceptTradingComposerType = Record<string, never>;
export class ConfirmAcceptTradingComposer implements IOutgoingPacket<ConfirmAcceptTradingComposerType> {
    public compose(): number[] {
        return [];
    }
}
