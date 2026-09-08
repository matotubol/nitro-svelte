import { untrack } from 'svelte';
import { TradingCloseReason, TradingLimits } from '@nitrodevco/nitro-api';
import {
    TradeSilverFeeMessage,
    TradeSilverSetMessage,
    TradingAcceptEventMessage,
    TradingCloseEventMessage,
    TradingCompletedEventMessage,
    TradingConfirmationEventMessage,
    TradingItemListEventMessage,
    TradingNotOpenEventMessage,
    TradingOpenEventMessage,
    TradingOpenFailedEventMessage,
    TradingOtherNotAllowedEventMessage,
    TradingYouAreNotAllowedEventMessage,
} from '@nitrodevco/nitro-packets';
import { user } from '#base/features/user/api';
import { config } from '#base/runtime/config/config.state.svelte';
import { furniData } from '#base/runtime/assets/furniData.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { listen } from '#base/runtime/net/listen.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { room } from '../room.state.svelte';
import { roomUnits } from '../roomUnits.state.svelte';
import { trading } from '../trading/trading.state.svelte';
import { tradeGroups } from '../trading/tradingModel';
import type { TradeFurniture } from '../trading/tradingModel';

/** Turbo furniture trading; subscriptions live with the session, including while inventory is closed. */
export const tradingHandler = (): void => {
    const enabled = () => {
        const setting = config.values['trading.protocol.enabled'];
        return setting === undefined || setting === true;
    };
    $effect(() => {
        if (!enabled()) return;
        return untrack(() => trading.attachSocketTransport());
    });
    // Correlation metadata only. Room resets invalidate the token; reconnects change epoch.
    let token = -1;
    let epoch = -1;
    let roomId: number | undefined;
    const current = () =>
        enabled() &&
        room.isInRoom &&
        token === trading.visitToken &&
        epoch === socket.epoch &&
        roomId === room.id;
    const normalizeItem = (item: TradeFurniture): TradeFurniture => ({
        ...item,
        isGroupable:
            item.isGroupable &&
            !(item.isWallItem && furniData.getWallItem(item.spriteId)?.isExternalImage),
    });

    listen(
        TradingOpenEventMessage,
        data => {
            if (
                !room.isInRoom ||
                ![data.userId, data.otherUserId].includes(user.userId)
            )
                return;
            const ownFirst = data.userId === user.userId;
            const peerId = ownFirst ? data.otherUserId : data.userId;
            const peer = roomUnits.all.find(unit => unit.webId === peerId);
            if (!peer) return;
            const visit = trading.visitToken;
            if (
                !trading.applyOpen(
                    visit,
                    {
                        userId: user.userId,
                        name: user.info.name,
                        canTrade: ownFirst ? data.userCanTrade : data.otherUserCanTrade,
                    },
                    {
                        userId: peerId,
                        name: peer.name,
                        canTrade: ownFirst ? data.otherUserCanTrade : data.userCanTrade,
                    },
                )
            )
                return;
            token = visit;
            epoch = socket.epoch;
            roomId = room.id;
        },
        enabled,
    );
    listen(
        TradingItemListEventMessage,
        data => {
            if (!current()) return;
            const ownFirst = data.first.userId === user.userId;
            const own = ownFirst ? data.first : data.second;
            const other = ownFirst ? data.second : data.first;
            const ownItems = own.items.map(normalizeItem);
            const otherItems = other.items.map(normalizeItem);
            if (
                [ownItems, otherItems].some(
                    items => tradeGroups(items).length > TradingLimits.MaxGroups,
                )
            ) {
                trading.applyRestriction(token, user.userId);
                trading.rejectCommand(
                    token,
                    i18n.t(
                        'inventory.trading.invalid_offer',
                        'This offer cannot be displayed safely. Cancel the trade.',
                    ),
                );
                return;
            }
            trading.applyOffers(
                token,
                { ...own, items: ownItems },
                { ...other, items: otherItems },
            );
        },
        enabled,
    );
    listen(
        TradingAcceptEventMessage,
        data => {
            if (current()) trading.applyAccepted(token, data.userId, data.userAccepts);
        },
        enabled,
    );
    listen(
        TradingConfirmationEventMessage,
        () => {
            if (current()) trading.applyConfirmation(token);
        },
        enabled,
    );
    listen(
        TradingCompletedEventMessage,
        () => {
            if (current()) trading.applyCompleted(token);
        },
        enabled,
    );
    listen(
        TradingCloseEventMessage,
        data => {
            if (!current()) return;
            trading.applyClosed(
                token,
                data.reason === TradingCloseReason.CommitError
                    ? i18n.t(
                          'inventory.trading.notification.commiterror.info',
                          'The exchange could not be completed.',
                      )
                    : i18n.t('inventory.trading.info.closed', 'The trade was closed.'),
            );
        },
        enabled,
    );
    listen(
        TradingOpenFailedEventMessage,
        data => {
            if (!room.isInRoom || trading.phase !== 'opening') return;
            trading.rejectCommand(
                trading.visitToken,
                i18n.t(
                    `inventory.trading.openfail.${data.reason}`,
                    'The trade could not be opened.',
                    { otherusername: data.otherUserName },
                ),
            );
        },
        enabled,
    );
    listen(
        TradingNotOpenEventMessage,
        () => {
            if (current() || trading.phase === 'opening')
                trading.applyClosed(trading.visitToken);
        },
        enabled,
    );
    listen(
        TradingYouAreNotAllowedEventMessage,
        () => {
            if (current()) trading.applyRestriction(token, user.userId);
        },
        enabled,
    );
    listen(
        TradingOtherNotAllowedEventMessage,
        () => {
            if (current() && trading.other)
                trading.applyRestriction(token, trading.other.userId);
        },
        enabled,
    );
    listen(
        TradeSilverFeeMessage,
        data => {
            if (current())
                trading.applySilver(
                    token,
                    data.silverFee,
                    trading.ownSilver,
                    trading.otherSilver,
                );
        },
        enabled,
    );
    listen(
        TradeSilverSetMessage,
        data => {
            if (current())
                trading.applySilver(
                    token,
                    trading.requiredSilver,
                    data.playerSilver,
                    data.otherPlayerSilver,
                );
        },
        enabled,
    );
};
