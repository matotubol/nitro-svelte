import {
    TradeAction,
    TradeActionResult,
    TradeStage,
    TradingLimits,
} from '@nitrodevco/nitro-api';
import { OpenTradingComposer, TradeActionComposer } from '@nitrodevco/nitro-packets';
import type { TradeStateMessageType } from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';
import { createRequestId } from '#base/runtime/session/requestId';
import { roomScope, connectionScope } from '#base/runtime/session/scopes';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { roomBuild } from '../roomBuild.state.svelte';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { canOfferFurniture, tradeGroups, TRADE_CONFIRM_SECONDS } from './tradingModel';
import type {
    TradeCommand,
    TradeContext,
    TradeFurniture,
    TradeNameWarning,
    TradeNotice,
    TradeOffer,
    TradeParticipant,
    TradePhase,
    TradeTransport,
} from './tradingModel';
import { forgetTrade, recoverTrade, rememberTrade, tradeScope } from './tradeRecovery';
import type { TradeHandle } from './tradeRecovery';

const resultMessage = (result: TradeActionResult): string => {
    switch (result) {
        case TradeActionResult.NotOpen:
            return i18n.t(
                'inventory.trading.result.not_open',
                'The trade is no longer open.',
            );
        case TradeActionResult.NotParticipant:
            return i18n.t(
                'inventory.trading.result.not_participant',
                'You are no longer part of this trade.',
            );
        case TradeActionResult.StaleRevision:
            return i18n.t(
                'inventory.trading.result.stale',
                'The trade changed. Review both offers again.',
            );
        case TradeActionResult.WrongStage:
            return i18n.t(
                'inventory.trading.result.stage',
                'This action is unavailable at this stage of the trade.',
            );
        case TradeActionResult.ItemUnavailable:
            return i18n.t(
                'inventory.trading.result.item',
                'The item is unavailable for trade.',
            );
        case TradeActionResult.TooManyItems:
            return i18n.t(
                'inventory.trading.result.count',
                'This offer exceeds the trade size limit. Try a smaller offer.',
            );
        case TradeActionResult.TooManyGroups:
            return i18n.t(
                'inventory.trading.result.groups',
                'This offer contains too many different items.',
            );
        case TradeActionResult.EmptyOffer:
            return i18n.t(
                'inventory.trading.result.empty',
                'Add an item before locking the trade.',
            );
        case TradeActionResult.SettlementRefused:
            return i18n.t(
                'inventory.trading.result.refused',
                'The exchange was refused. No items moved.',
            );
        default:
            return '';
    }
};

export class TradingState {
    phase: TradePhase = $state('idle');
    own: TradeParticipant | undefined = $state.raw(undefined);
    other: TradeParticipant | undefined = $state.raw(undefined);
    ownOffer: TradeOffer | undefined = $state.raw(undefined);
    otherOffer: TradeOffer | undefined = $state.raw(undefined);
    ownAccepted = $state(false);
    otherAccepted = $state(false);
    secondsLeft = $state(0);
    noticeDialog = $state.raw<TradeNotice>();
    readonly notice = $derived(this.noticeDialog?.message ?? '');
    nameWarning = $state.raw<TradeNameWarning>();
    pending: TradeAction | undefined = $state(undefined);
    private handle: TradeHandle | undefined;
    private scope = '';
    private epoch = -1;
    private revision = 0;
    private stateVersion = -1;
    private pendingId = '';
    private opening: { roomId: number; peerId: number; requestId: string } | undefined;
    private statusId = '';
    private blockedOffer = $state(false);
    private readonly countdown = new TimerBag();
    private readonly responses = new TimerBag();
    private readonly retired: string[] = [];
    private transport: TradeTransport | undefined;
    private context: (() => TradeContext) | undefined;

    readonly active = $derived(
        [
            'opening',
            'offering',
            'countdown',
            'confirming',
            'waiting',
            'settling',
            'cancelling',
        ].includes(this.phase),
    );
    readonly canEdit = $derived(
        this.phase === 'offering' &&
            !this.ownAccepted &&
            this.pending === undefined &&
            !this.blockedOffer,
    );
    readonly canConfirm = $derived(
        this.phase === 'confirming' &&
            this.pending === undefined &&
            !this.nameWarning &&
            !this.blockedOffer &&
            this.ownAccepted &&
            this.otherAccepted,
    );
    readonly canAccept = $derived(
        this.phase === 'offering' &&
            this.pending === undefined &&
            !this.nameWarning &&
            !this.blockedOffer &&
            (this.ownAccepted ||
                !!this.ownOffer?.items.length ||
                !!this.otherOffer?.items.length),
    );
    readonly canCancel = $derived(
        this.active && this.phase !== 'settling' && this.phase !== 'cancelling',
    );

    attachSocketTransport(context: () => TradeContext): () => void {
        return this.attachTransport(command => {
            if (socket.phase !== 'ready') return false;
            socket.send(
                command.type === 'open'
                    ? new OpenTradingComposer(command)
                    : new TradeActionComposer(command),
            );
            return true;
        }, context);
    }

    attachTransport(
        transport: TradeTransport,
        context: () => TradeContext,
    ): () => void {
        this.transport = transport;
        this.context = context;
        const resetRoom = roomScope.onReset(() => {
            const live = context();
            this.reset();
            if (live.server && live.playerId > 0)
                this.responses.timeout(() => this.restore(live.playerId), 0);
        });
        const resetConnection = connectionScope.onReset(() => {
            this.reset();
            this.retired.length = 0;
        });
        return () => {
            resetRoom();
            resetConnection();
            if (this.transport !== transport) return;
            this.reset();
            this.transport = undefined;
            this.context = undefined;
        };
    }

    requestOpen(roomObjectId: number, peerId: number): boolean {
        if (
            this.active ||
            !Number.isInteger(roomObjectId) ||
            roomObjectId < 0 ||
            roomObjectId > 0x7fffffff ||
            !Number.isInteger(peerId) ||
            peerId <= 0 ||
            peerId > 0x7fffffff
        )
            return false;
        this.reset();
        windows.show('inventory');
        const live = this.context?.();
        if (
            !live?.server ||
            live.roomId <= 0 ||
            live.playerId <= 0 ||
            peerId === live.playerId ||
            !this.transport
        ) {
            this.phase = 'unavailable';
            this.showNotice(
                i18n.t(
                    'inventory.trading.unavailable',
                    'Trading is not available on this hotel yet.',
                ),
            );
            return false;
        }
        const requestId = createRequestId();
        this.opening = { roomId: live.roomId, peerId, requestId };
        this.scope = tradeScope(live.server, live.playerId);
        this.epoch = live.epoch;
        this.phase = 'opening';
        const command: TradeCommand = { type: 'open', ...this.opening, roomObjectId };
        if (!this.transport(command)) {
            this.openFailed(requestId, 'The trade request could not be sent.');
            return false;
        }
        this.responses.timeout(() => {
            const current = this.context?.();
            if (
                !current ||
                this.opening?.requestId !== requestId ||
                current.epoch !== this.epoch ||
                current.roomId !== command.roomId ||
                this.scope !== tradeScope(current.server, current.playerId)
            )
                return;
            if (this.phase === 'opening') this.transport?.(command);
            this.responses.timeout(
                () =>
                    this.openFailed(
                        requestId,
                        'Could not verify the trade invitation.',
                    ),
                5000,
            );
        }, 5000);
        return true;
    }

    openFailed(
        requestId: string,
        message: string,
        kind: 'alert' | 'openFailure' = 'openFailure',
    ): void {
        const live = this.context?.();
        if (
            !live ||
            this.opening?.requestId !== requestId ||
            live.epoch !== this.epoch ||
            this.opening.roomId !== live.roomId ||
            this.scope !== tradeScope(live.server, live.playerId)
        )
            return;
        this.reset();
        this.phase = 'closed';
        this.showNotice(message, kind);
    }

    restore(playerId: number): void {
        const live = this.context?.();
        if (!live?.server || playerId <= 0 || live.playerId !== playerId) return;
        const scope = tradeScope(live.server, playerId);
        if (this.handle && this.scope === scope && this.epoch === live.epoch) return;
        const handle = recoverTrade(scope);
        if (!handle) return;
        this.reset();
        this.handle = handle;
        this.scope = scope;
        this.epoch = live.epoch;
        this.phase = 'settling';
        windows.show('inventory');
        this.check();
    }

    apply(snapshot: TradeStateMessageType): void {
        const live = this.context?.();
        if (!live?.server || live.playerId <= 0 || !this.transport) return;
        const own =
            snapshot.first.playerId === live.playerId
                ? snapshot.first
                : snapshot.second;
        const peer = own === snapshot.first ? snapshot.second : snapshot.first;
        if (own.playerId !== live.playerId) return;
        const scope = tradeScope(live.server, live.playerId);
        const terminal =
            snapshot.stage === TradeStage.Completed ||
            snapshot.stage === TradeStage.Closed;
        const cancelOpening =
            this.phase === 'cancelling' &&
            this.opening?.requestId === snapshot.requestId;
        if (!this.handle) {
            if (
                !live.roomId ||
                snapshot.roomId !== live.roomId ||
                this.retired.includes(snapshot.tradeId)
            )
                return;
            if (snapshot.requestId) {
                // A retried opening can already contain offers received by the other participant.
                if (
                    !this.opening ||
                    this.opening.requestId !== snapshot.requestId ||
                    this.opening.peerId !== peer.playerId ||
                    this.opening.roomId !== live.roomId ||
                    this.epoch !== live.epoch ||
                    this.scope !== scope
                )
                    return;
            } else if (
                this.phase === 'cancelling' ||
                snapshot.stage !== TradeStage.Offering ||
                snapshot.revision !== 0 ||
                own.items.length ||
                peer.items.length ||
                own.accepted ||
                peer.accepted ||
                own.confirmed ||
                peer.confirmed
            ) {
                return;
            }
            this.opening = undefined;
            this.handle = { tradeId: snapshot.tradeId, peerId: peer.playerId };
            this.scope = scope;
            this.epoch = live.epoch;
            this.responses.disposeAll();
            roomBuild.cancel();
            if (!cancelOpening) windows.show('inventory');
        }
        if (
            this.scope !== scope ||
            this.epoch !== live.epoch ||
            snapshot.tradeId !== this.handle.tradeId ||
            peer.playerId !== this.handle.peerId
        )
            return;
        const acknowledges =
            !!snapshot.requestId &&
            (snapshot.requestId === this.pendingId ||
                snapshot.requestId === this.statusId);
        if (terminal) {
            // A terminal status can come from SQL after a restart with stateVersion zero.
            this.retire(snapshot.tradeId);
            forgetTrade(this.scope);
            this.clear();
            this.phase =
                snapshot.stage === TradeStage.Completed ? 'completed' : 'closed';
            this.showNotice(
                snapshot.stage === TradeStage.Completed
                    ? i18n.t('inventory.trading.completed', 'Trade completed.')
                    : resultMessage(snapshot.result) ||
                          i18n.t(
                              'inventory.trading.info.closed',
                              'The trade was closed.',
                          ),
                'alert',
                snapshot.result === TradeActionResult.SettlementRefused
                    ? i18n.t(
                          'inventory.trading.notification.commiterror.caption',
                          'Trade could not be completed',
                      )
                    : undefined,
            );
            return;
        }
        if (
            snapshot.stage !== TradeStage.Settling &&
            (!snapshot.roomId || snapshot.roomId !== live.roomId)
        )
            return;
        if (acknowledges) {
            this.pending = undefined;
            this.pendingId = '';
            this.statusId = '';
            this.responses.disposeAll();
            const message = resultMessage(snapshot.result);
            if (message) this.showNotice(message);
            else if (this.noticeDialog?.kind !== 'gift') this.dismissNotice();
        }
        if (
            snapshot.stage === TradeStage.Settling &&
            snapshot.roomId === 0 &&
            acknowledges
        ) {
            this.countdown.disposeAll();
            this.phase = 'settling';
            rememberTrade(scope, this.handle);
            this.scheduleStatus();
            return;
        }
        if (
            snapshot.stateVersion < this.stateVersion ||
            (snapshot.stateVersion === this.stateVersion && !acknowledges)
        ) {
            if (
                this.phase === 'waiting' ||
                this.phase === 'settling' ||
                this.pending !== undefined
            )
                this.scheduleStatus();
            return;
        }

        const startReview =
            this.revision !== snapshot.revision ||
            !['countdown', 'confirming'].includes(this.phase);
        this.stateVersion = snapshot.stateVersion;
        this.revision = snapshot.revision;
        this.own = { userId: own.playerId, name: own.name };
        this.other = { userId: peer.playerId, name: peer.name };
        this.ownAccepted = own.accepted;
        this.otherAccepted = peer.accepted;
        this.blockedOffer = [own, peer].some(
            side => tradeGroups(side.items).length > TradingLimits.MaxGroups,
        );
        this.ownOffer = {
            userId: own.playerId,
            items: this.blockedOffer ? [] : own.items,
        };
        this.otherOffer = {
            userId: peer.playerId,
            items: this.blockedOffer ? [] : peer.items,
        };
        if (this.blockedOffer)
            this.showNotice(
                i18n.t(
                    'inventory.trading.result.undisplayable',
                    'This offer cannot be displayed safely. Cancel the trade.',
                ),
            );
        else if (this.noticeDialog?.kind === 'gift' && peer.items.length)
            this.dismissNotice();

        if (snapshot.stage === TradeStage.Settling || own.confirmed) {
            this.countdown.disposeAll();
            this.phase =
                snapshot.stage === TradeStage.Settling ? 'settling' : 'waiting';
            rememberTrade(scope, this.handle);
            this.scheduleStatus();
        } else if (snapshot.stage === TradeStage.Offering) {
            this.countdown.disposeAll();
            this.secondsLeft = 0;
            this.phase =
                this.pending === TradeAction.Cancel ? 'cancelling' : 'offering';
            if (this.pending !== TradeAction.Confirm) forgetTrade(scope);
        } else {
            if (acknowledges) forgetTrade(scope);
            if (startReview) this.beginCountdown();
        }
        if (cancelOpening) this.cancel();
        if (this.pending !== undefined) this.scheduleStatus();
    }

    canOffer(item: TradeFurniture): boolean {
        return this.canEdit && canOfferFurniture(item, this.ownOffer?.items ?? []);
    }

    offer(items: readonly TradeFurniture[]): boolean {
        if (!this.canEdit || !items.length) return false;
        const offered = [...(this.ownOffer?.items ?? [])];
        for (const item of items) {
            if (!canOfferFurniture(item, offered)) return false;
            offered.push(item);
        }
        return this.send(
            TradeAction.Add,
            items.map(item => item.itemId),
        );
    }

    remove(itemId: number): boolean {
        return (
            this.canEdit &&
            !!this.ownOffer?.items.some(item => item.itemId === itemId) &&
            this.send(TradeAction.Remove, [itemId])
        );
    }

    accept(): boolean {
        if (!this.canAccept) return false;
        const gift = !this.ownAccepted && !this.otherOffer?.items.length;
        const sent = this.send(
            this.ownAccepted ? TradeAction.Unlock : TradeAction.Lock,
        );
        if (sent && gift)
            this.showNotice(
                i18n.t(
                    'inventory.trading.warning.other_not_offering',
                    'The other player is not offering any items. You are giving your items away.',
                ),
                'gift',
            );
        return sent;
    }

    confirm(): boolean {
        if (!this.canConfirm || !this.handle) return false;
        // Save before handing consent to the socket. Recover using a read-only status request.
        rememberTrade(this.scope, this.handle);
        if (this.send(TradeAction.Confirm)) return true;
        forgetTrade(this.scope);
        return false;
    }

    cancel(): void {
        if (this.opening) {
            this.phase = 'cancelling';
            return;
        }
        if (!this.handle) {
            this.reset();
            return;
        }
        if (this.phase === 'settling' || this.phase === 'cancelling') return;
        if (this.send(TradeAction.Cancel)) this.phase = 'cancelling';
    }

    dismissNotice(): void {
        this.noticeDialog = undefined;
    }

    showNameWarning(warning: Omit<TradeNameWarning, 'unlockAt'>): void {
        this.nameWarning = { ...warning, unlockAt: Date.now() + 6000 };
    }

    dismissNameWarning(): void {
        if (this.nameWarning && Date.now() >= this.nameWarning.unlockAt)
            this.nameWarning = undefined;
    }

    private showNotice(
        message: string,
        kind: TradeNotice['kind'] = 'alert',
        title?: string,
    ): void {
        this.noticeDialog = { kind, message, title };
    }

    private beginCountdown(): void {
        this.countdown.disposeAll();
        this.phase = 'countdown';
        this.secondsLeft = TRADE_CONFIRM_SECONDS;
        const deadline = Date.now() + TRADE_CONFIRM_SECONDS * 1000;
        this.countdown.interval(() => {
            this.secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            if (this.secondsLeft) return;
            this.countdown.disposeAll();
            this.phase = 'confirming';
        }, 250);
    }

    private send(action: TradeAction, itemIds: readonly number[] = []): boolean {
        const live = this.context?.();
        if (
            !live ||
            !this.handle ||
            this.epoch !== live.epoch ||
            this.scope !== tradeScope(live.server, live.playerId)
        )
            return false;
        const requestId = createRequestId();
        if (
            !this.transport?.({
                type: 'action',
                ...this.handle,
                reviewRevision: this.revision,
                requestId,
                action,
                itemIds,
            })
        ) {
            this.showNotice(
                i18n.t(
                    'inventory.trading.result.send_failed',
                    'The trade request could not be sent.',
                ),
            );
            return false;
        }
        this.dismissNotice();
        this.statusId = '';
        this.pending = action;
        this.pendingId = requestId;
        this.scheduleStatus();
        return true;
    }

    private check(): void {
        const live = this.context?.();
        if (
            !live ||
            !this.handle ||
            live.epoch !== this.epoch ||
            this.scope !== tradeScope(live.server, live.playerId)
        )
            return;
        if (!this.statusId) this.statusId = createRequestId();
        this.transport?.({
            type: 'action',
            ...this.handle,
            reviewRevision: this.revision,
            requestId: this.statusId,
            action: TradeAction.Status,
            itemIds: [],
        });
        this.scheduleStatus();
    }

    private scheduleStatus(): void {
        this.responses.disposeAll();
        this.responses.timeout(() => this.check(), 5000);
    }

    private retire(id: string): void {
        if (this.retired.includes(id)) return;
        this.retired.push(id);
        if (this.retired.length > 128) this.retired.shift();
    }

    reset(): void {
        if (this.handle) this.retire(this.handle.tradeId);
        this.clear();
        this.phase = 'idle';
    }

    private clear(): void {
        this.countdown.disposeAll();
        this.responses.disposeAll();
        this.handle = undefined;
        this.opening = undefined;
        this.scope = '';
        this.epoch = -1;
        this.pendingId = this.statusId = '';
        this.own = this.other = undefined;
        this.ownOffer = this.otherOffer = undefined;
        this.pending = undefined;
        this.stateVersion = -1;
        this.revision = 0;
        this.ownAccepted = this.otherAccepted = this.blockedOffer = false;
        this.secondsLeft = 0;
        this.dismissNotice();
        this.nameWarning = undefined;
    }
}

export const trading = new TradingState();
