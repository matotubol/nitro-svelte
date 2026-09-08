import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type ConfirmDeclineTradingComposerType = Record<string, never>;
export class ConfirmDeclineTradingComposer implements IOutgoingPacket<ConfirmDeclineTradingComposerType> {
    public compose(): number[] {
        return [];
    }
}
