import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
import { tradingItemId } from './tradingValidation';
export type AddItemToTradeComposerType = { readonly itemId: number };
export class AddItemToTradeComposer implements IOutgoingPacket<AddItemToTradeComposerType> {
    private readonly itemId: number;
    constructor({ itemId }: AddItemToTradeComposerType) {
        this.itemId = tradingItemId(itemId);
    }
    public compose(): number[] {
        return [this.itemId];
    }
}
