import { isTradeIdentifier, TradeAction, TradingLimits } from '@nitrodevco/nitro-api';
import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type TradeActionComposerType = {
    readonly tradeId: string;
    readonly peerId: number;
    readonly reviewRevision: number;
    readonly requestId: string;
    readonly action: TradeAction;
    readonly itemIds: readonly number[];
};

export class TradeActionComposer implements IOutgoingPacket<TradeActionComposerType> {
    public constructor(private readonly params: TradeActionComposerType) {}

    public compose(): (number | string)[] {
        const { tradeId, peerId, reviewRevision, requestId, action, itemIds } =
            this.params;
        if (
            !isTradeIdentifier(tradeId) ||
            !isTradeIdentifier(requestId) ||
            !Number.isInteger(peerId) ||
            peerId <= 0 ||
            peerId > 0x7fffffff ||
            !Number.isInteger(reviewRevision) ||
            reviewRevision < 0 ||
            reviewRevision > 0x7fffffff ||
            !Number.isInteger(action) ||
            action < TradeAction.Add ||
            action > TradeAction.Status
        )
            throw new RangeError('Invalid trade action');
        if (
            itemIds.length > TradingLimits.MaxItems ||
            new Set(itemIds).size !== itemIds.length ||
            itemIds.some(
                id => !Number.isInteger(id) || id === 0 || Math.abs(id) > 0x7fffffff,
            ) ||
            (action === TradeAction.Add
                ? itemIds.length === 0
                : action === TradeAction.Remove
                  ? itemIds.length !== 1
                  : itemIds.length !== 0)
        )
            throw new RangeError('Invalid item list for trade action');
        return [
            tradeId,
            peerId,
            reviewRevision,
            requestId,
            action,
            itemIds.length,
            ...itemIds,
        ];
    }
}
