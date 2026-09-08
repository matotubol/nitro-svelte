import { TradingLimits } from '@nitrodevco/nitro-api';
import type {
    IIncomingPacket,
    IMessageDataWrapper,
    ITradingItem,
} from '@nitrodevco/nitro-api';
import { parseTradingItem } from './TradingItemParser';
export type TradingOfferData = {
    userId: number;
    items: ITradingItem[];
    itemCount: number;
    credits: number;
};
export type TradingItemListEventMessageType = {
    first: TradingOfferData;
    second: TradingOfferData;
};
const parseOffer = (wrapper: IMessageDataWrapper): TradingOfferData => {
    const userId = wrapper.readInt();
    const count = wrapper.readInt();
    if (count < 0 || count > TradingLimits.MaxItems)
        throw new RangeError('Invalid trading item count');
    const items: ITradingItem[] = [];
    const ids = new Set<number>();
    for (let i = 0; i < count; i++) {
        const item = parseTradingItem(wrapper);
        if (ids.has(item.itemId)) throw new Error('Duplicate trading item ID');
        ids.add(item.itemId);
        items.push(item);
    }
    const itemCount = wrapper.readInt();
    const credits = wrapper.readInt();
    if (
        userId <= 0 ||
        itemCount < 0 ||
        itemCount > TradingLimits.MaxItems ||
        credits < 0
    )
        throw new RangeError('Invalid trading offer totals');
    return { userId, items, itemCount, credits };
};
export class TradingItemListEventMessage implements IIncomingPacket<TradingItemListEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): TradingItemListEventMessageType {
        const first = parseOffer(wrapper);
        const second = parseOffer(wrapper);
        if (first.userId === second.userId)
            throw new Error('Trading participants must differ');
        return { first, second };
    }
}
