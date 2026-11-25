import {
    isTradeIdentifier,
    TradeActionResult,
    TradeStage,
    TradingLimits,
} from '@nitrodevco/nitro-api';
import type {
    IIncomingPacket,
    IMessageDataWrapper,
    ITradingItem,
} from '@nitrodevco/nitro-api';
import { parseTradingItem } from './TradingItemParser';

export type TradeSideData = {
    readonly playerId: number;
    readonly name: string;
    readonly accepted: boolean;
    readonly confirmed: boolean;
    readonly items: readonly ITradingItem[];
};

export type TradeStateMessageType = {
    readonly tradeId: string;
    readonly roomId: number;
    readonly revision: number;
    readonly stateVersion: number;
    readonly stage: TradeStage;
    readonly requestId: string;
    readonly result: TradeActionResult;
    readonly first: TradeSideData;
    readonly second: TradeSideData;
};

const side = (wrapper: IMessageDataWrapper, seen: Set<number>): TradeSideData => {
    const playerId = wrapper.readInt();
    const name = wrapper.readString();
    const accepted = wrapper.readBoolean();
    const confirmed = wrapper.readBoolean();
    const count = wrapper.readInt();
    if (playerId <= 0 || count < 0 || count > TradingLimits.MaxItems)
        throw new RangeError('Invalid trade participant or offer size');
    const items: ITradingItem[] = [];
    for (let i = 0; i < count; i++) {
        const item = parseTradingItem(wrapper);
        if (!item.itemId || item.itemId === -0x80000000 || seen.has(item.itemId))
            throw new RangeError('Invalid or duplicate trade item');
        seen.add(item.itemId);
        items.push(item);
    }
    return { playerId, name, accepted, confirmed, items };
};

export class TradeStateMessage implements IIncomingPacket<TradeStateMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradeStateMessageType {
        const tradeId = wrapper.readString();
        const roomId = wrapper.readInt();
        const revision = wrapper.readInt();
        const stateVersion = wrapper.readInt();
        const stage = wrapper.readInt();
        const requestId = wrapper.readString();
        const result = wrapper.readInt();
        if (
            !isTradeIdentifier(tradeId) ||
            (requestId !== '' && !isTradeIdentifier(requestId)) ||
            roomId < 0 ||
            revision < 0 ||
            stateVersion < 0 ||
            stage < TradeStage.Offering ||
            stage > TradeStage.Closed ||
            result < TradeActionResult.Applied ||
            result > TradeActionResult.SettlementRefused
        )
            throw new RangeError('Invalid trade state');
        const seen = new Set<number>();
        const first = side(wrapper, seen);
        const second = side(wrapper, seen);
        if (first.playerId >= second.playerId || wrapper.bytesAvailable)
            throw new Error('Invalid trade snapshot');
        return {
            tradeId,
            roomId,
            revision,
            stateVersion,
            stage,
            requestId,
            result,
            first,
            second,
        };
    }
}
