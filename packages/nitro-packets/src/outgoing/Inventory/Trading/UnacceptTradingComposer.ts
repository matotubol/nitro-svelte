import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type UnacceptTradingComposerType = Record<string, never>;
export class UnacceptTradingComposer implements IOutgoingPacket<UnacceptTradingComposerType> {
    public compose(): number[] {
        return [];
    }
}
