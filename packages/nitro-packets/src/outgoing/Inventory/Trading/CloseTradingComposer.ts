import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type CloseTradingComposerType = Record<string, never>;
export class CloseTradingComposer implements IOutgoingPacket<CloseTradingComposerType> {
    public compose(): number[] {
        return [];
    }
}
