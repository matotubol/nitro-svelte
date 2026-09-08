import { TradingLimits } from '@nitrodevco/nitro-api';
import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
import { tradingItemId } from './tradingValidation';
export type AddItemsToTradeComposerType = { readonly itemIds: readonly number[] };
export class AddItemsToTradeComposer implements IOutgoingPacket<AddItemsToTradeComposerType> {
    private readonly itemIds: readonly number[];
    constructor({ itemIds }: AddItemsToTradeComposerType) {
        if (
            !itemIds.length ||
            itemIds.length > TradingLimits.MaxItems ||
            new Set(itemIds).size !== itemIds.length
        )
            throw new RangeError('Trading requires 1-1500 distinct item IDs');
        this.itemIds = itemIds.map(tradingItemId);
    }
    public compose(): number[] {
        return [this.itemIds.length, ...this.itemIds];
    }
}
