import {
    FurnitureSpecialType,
    StringDataType,
    TradingLimits,
} from '@nitrodevco/nitro-api';
import type { ITradingItem } from '@nitrodevco/nitro-api';
import type { AvatarGenderType } from '@nitrodevco/nitro-api';
import type {
    OpenTradingComposerType,
    TradeActionComposerType,
} from '@nitrodevco/nitro-packets';

export const TRADE_CONFIRM_SECONDS = 3;

/** The furniture properties needed to offer or display an inventory item. */
export type TradeFurniture = Pick<
    ITradingItem,
    | 'itemId'
    | 'spriteId'
    | 'type'
    | 'category'
    | 'stuffData'
    | 'isGroupable'
    | 'isTradeable'
    | 'isWallItem'
> &
    Partial<
        Pick<ITradingItem, 'extra' | 'creationDay' | 'creationMonth' | 'creationYear'>
    >;
export type TradeParticipant = {
    readonly userId: number;
    readonly name: string;
};
export type TradeOffer = {
    readonly userId: number;
    readonly items: readonly TradeFurniture[];
};
export type TradePhase =
    | 'idle'
    | 'opening'
    | 'offering'
    | 'countdown'
    | 'confirming'
    | 'waiting'
    | 'settling'
    | 'cancelling'
    | 'completed'
    | 'closed'
    | 'unavailable';

export type TradeNotice = {
    readonly kind: 'alert' | 'openFailure' | 'gift';
    readonly message: string;
    readonly title?: string;
};

export type TradeNameWarning = {
    readonly name: string;
    readonly avatar?: { figure: string; gender: AvatarGenderType };
    readonly roomMatches: readonly string[];
    readonly friendMatches: readonly string[];
    readonly unlockAt: number;
};

export type TradeCommand =
    | ({ type: 'open' } & OpenTradingComposerType)
    | ({ type: 'action' } & TradeActionComposerType);
export type TradeTransport = (command: TradeCommand) => boolean;
export type TradeContext = {
    readonly playerId: number;
    readonly roomId: number;
    readonly epoch: number;
    readonly server: string;
};

/** TradingModel.canAddItemToTrade: posters and guild furniture keep their variants. */
export const sameTradeGroup = (a: TradeFurniture, b: TradeFurniture): boolean => {
    if (
        !a.isGroupable ||
        !b.isGroupable ||
        a.spriteId !== b.spriteId ||
        a.isWallItem !== b.isWallItem ||
        a.category !== b.category
    )
        return false;
    if (a.category === FurnitureSpecialType.Poster)
        return a.stuffData.getLegacyString() === b.stuffData.getLegacyString();
    if (a.category === FurnitureSpecialType.GuildFurni) {
        // TradingModel.getGuildFurniType uses only the four guild identity fields.
        const guildKey = (item: TradeFurniture) =>
            item.stuffData instanceof StringDataType
                ? [1, 2, 3, 4]
                      .map(index => (item.stuffData as StringDataType).getValue(index))
                      .join('\u0000')
                : '';
        return guildKey(a) === guildKey(b);
    }
    return true;
};

export const tradeGroups = (
    items: readonly TradeFurniture[],
): readonly (readonly TradeFurniture[])[] => {
    const groups: TradeFurniture[][] = [];
    for (const item of items) {
        const group = groups.find(existing => sameTradeGroup(existing[0], item));
        if (group) group.push(item);
        else groups.push([item]);
    }
    return groups;
};

export const canOfferFurniture = (
    item: TradeFurniture,
    offered: readonly TradeFurniture[],
): boolean =>
    item.isTradeable &&
    offered.length < TradingLimits.MaxItems &&
    !offered.some(existing => existing.itemId === item.itemId) &&
    (tradeGroups(offered).length < TradingLimits.MaxGroups ||
        offered.some(existing => sameTradeGroup(existing, item)));
