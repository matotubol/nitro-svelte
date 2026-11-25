import { untrack } from 'svelte';
import { RoomObjectUserType, TradingOpenFailureReason } from '@nitrodevco/nitro-api';
import {
    TradeStateMessage,
    TradingOpenFailedEventMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';
import type { TradeSideData } from '@nitrodevco/nitro-packets';
import { friends } from '#base/features/friends/api';
import { user } from '#base/features/user/api';
import { config } from '#base/runtime/config/config.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { listen } from '#base/runtime/net/listen.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '../room.state.svelte';
import { roomUnits } from '../roomUnits.state.svelte';
import { matchingTradeNames } from '../trading/tradingNameMatches';
import { trading } from '../trading/trading.state.svelte';

const sideForDisplay = (side: TradeSideData): TradeSideData => ({
    ...side,
    items: side.items.map(item =>
        item.isGroupable &&
        item.isWallItem &&
        furniData.getWallItem(item.spriteId)?.isExternalImage
            ? { ...item, isGroupable: false }
            : item,
    ),
});

const openFailureFallback: Partial<Record<TradingOpenFailureReason, string>> = {
    [TradingOpenFailureReason.TradingDisabled]: 'Trading is disabled on this hotel.',
    [TradingOpenFailureReason.AccountDisabled]:
        'An account in this trade cannot trade.',
    [TradingOpenFailureReason.AccountLocked]: 'An account in this trade is locked.',
    [TradingOpenFailureReason.OtherUnavailable]:
        'The other player is no longer available to trade.',
    [TradingOpenFailureReason.RoomDisabled]: 'Trading is disabled in this room.',
};

export const tradingHandler = (): void => {
    const enabled = () => config.values['trading.protocol.enabled'] !== false;
    $effect(() => {
        if (!enabled()) return;
        return untrack(() =>
            trading.attachSocketTransport(() => ({
                playerId: user.userId,
                roomId: room.isInRoom ? (room.id ?? 0) : 0,
                epoch: socket.epoch,
                server: socket.serverUrl ?? '',
            })),
        );
    });
    listen(UserObjectMessage, data => trading.restore(data.userInfo.userId), enabled);
    listen(
        TradeStateMessage,
        data => {
            const hadPartner = !!trading.other;
            trading.apply({
                ...data,
                first: sideForDisplay(data.first),
                second: sideForDisplay(data.second),
            });

            const { own, other } = trading;
            if (hadPartner || trading.phase !== 'offering' || !own || !other) return;

            const players = roomUnits.all.filter(
                unit => unit.userType === RoomObjectUserType.User,
            );
            const peer = players.find(unit => unit.webId === other.userId);
            const roomNames = players
                .filter(
                    unit => unit.webId !== own.userId && unit.webId !== other.userId,
                )
                .map(unit => unit.name);
            const friendNames = friends.friendIds.flatMap(
                id => friends.summaries[id]?.name ?? [],
            );
            const roomMatches = matchingTradeNames(other.name, roomNames);
            const friendMatches = matchingTradeNames(other.name, friendNames);

            if (roomMatches.length || friendMatches.length)
                trading.showNameWarning({
                    name: other.name,
                    avatar: peer,
                    roomMatches,
                    friendMatches,
                });
        },
        enabled,
    );
    listen(
        TradingOpenFailedEventMessage,
        data => {
            const alreadyOpen =
                data.reason === TradingOpenFailureReason.AlreadyTrading ||
                data.reason === TradingOpenFailureReason.OtherAlreadyTrading;
            trading.openFailed(
                data.requestId,
                alreadyOpen
                    ? i18n.t(
                          'inventory.trading.info.already_open',
                          'One of the players is already trading.',
                      )
                    : i18n.t(
                          `inventory.trading.openfail.${data.reason}`,
                          openFailureFallback[data.reason] ??
                              'The trade could not be opened.',
                          { otherusername: data.otherUserName },
                      ),
                alreadyOpen ? 'alert' : 'openFailure',
            );
        },
        enabled,
    );
};
