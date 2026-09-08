import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
import { tradingItemId } from './tradingValidation';
export type RemoveItemFromTradeComposerType = { readonly itemId: number };
export class RemoveItemFromTradeComposer implements IOutgoingPacket<RemoveItemFromTradeComposerType> {
    private readonly itemId: number;
    constructor({ itemId }: RemoveItemFromTradeComposerType) {
        this.itemId = tradingItemId(itemId);
    }
    public compose(): number[] {
        return [this.itemId];
    }
}
