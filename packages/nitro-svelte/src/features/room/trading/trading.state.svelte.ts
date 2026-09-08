import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
import {
    AcceptTradingComposer,
    AddItemToTradeComposer,
    AddItemsToTradeComposer,
    CloseTradingComposer,
    ConfirmAcceptTradingComposer,
    ConfirmDeclineTradingComposer,
    OpenTradingComposer,
    RemoveItemFromTradeComposer,
    SilverFeeComposer,
    UnacceptTradingComposer,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { roomBuild } from '../roomBuild.state.svelte';
import { wallet } from '#base/features/user/api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';

import { canOfferFurniture, TRADE_CONFIRM_SECONDS } from './tradingModel';
import type {
    TradeCommand,
    TradeFurniture,
    TradeOffer,
    TradeParticipant,
    TradePhase,
    TradeTransport,
} from './tradingModel';

/** Room-visit state. Offers, locks and completion are always server-owned. */
export class TradingState {
    phase: TradePhase = $state('idle');
    own: TradeParticipant | undefined = $state.raw(undefined);
    other: TradeParticipant | undefined = $state.raw(undefined);
    ownOffer: TradeOffer | undefined = $state.raw(undefined);
    otherOffer: TradeOffer | undefined = $state.raw(undefined);
    ownAccepted = $state(false);
    otherAccepted = $state(false);
    secondsLeft = $state(0);
    requiredSilver = $state(0);
    ownSilver = $state(0);
    otherSilver = $state(0);
    notice = $state('');
    pending: TradeCommand['type'] | undefined = $state(undefined);
    private transport: TradeTransport | undefined;
    private readonly timers = new TimerBag();
    private generation = 0;
    private phaseBeforeCancel: TradePhase = 'offering';

    constructor() {
        roomScope.onReset(() => this.reset());
    }

    readonly active = $derived(
        [
            'opening',
            'offering',
            'countdown',
            'confirming',
            'waiting',
            'cancelling',
        ].includes(this.phase),
    );
    readonly canEdit = $derived(
        this.phase === 'offering' &&
            !this.ownAccepted &&
            !!this.own?.canTrade &&
            !this.pending,
    );
    readonly canAccept = $derived(
        this.phase === 'offering' &&
            !this.pending &&
            !!this.own?.canTrade &&
            !!this.other?.canTrade &&
            (this.ownAccepted ||
                ((!!this.ownOffer?.items.length || !!this.otherOffer?.items.length) &&
                    this.ownSilver + this.otherSilver >= this.requiredSilver)),
    );
    readonly canIncreaseSilver = $derived(
        this.canEdit &&
            this.requiredSilver > 0 &&
            this.ownSilver + this.otherSilver < this.requiredSilver &&
            this.ownSilver < wallet.silver,
    );
    readonly canDecreaseSilver = $derived(this.canEdit && this.ownSilver > 0);

    /** Register alongside the future Room session handlers; dispose on unmount. */
    attachSocketTransport(): () => void {
        return this.attachTransport(command => {
            if (socket.phase !== 'ready') return false;
            socket.send(this.composeCommand(command));
            return true;
        });
    }

    attachTransport(transport: TradeTransport): () => void {
        this.transport = transport;
        return () => {
            if (this.transport !== transport) return;
            this.transport = undefined;
            this.reset();
        };
    }

    requestOpen(roomObjectId: number): boolean {
        if (
            !Number.isInteger(roomObjectId) ||
            roomObjectId < 0 ||
            roomObjectId > 0x7fffffff
        )
            return false;
        windows.show('inventory');
        if (this.active) return false;
        this.reset();
        if (!this.transport) {
            this.phase = 'unavailable';
            return false;
        }
        this.phase = 'opening';
        if (!this.send({ type: 'open', roomObjectId })) {
            this.phase = 'closed';
            return false;
        }
        return true;
    }

    /** The adapter must capture this token at receipt; old visits cannot reopen a trade. */
    get visitToken(): number {
        return this.generation;
    }

    applyOpen(
        visitToken: number,
        own: TradeParticipant,
        other: TradeParticipant,
    ): boolean {
        if (
            visitToken !== this.generation ||
            !this.transport ||
            own.userId === other.userId ||
            ![own.userId, other.userId].every(
                id => Number.isSafeInteger(id) && id > 0,
            ) ||
            !['idle', 'opening', 'closed', 'completed'].includes(this.phase)
        )
            return false;
        this.clearOffer();
        this.own = own;
        this.other = other;
        this.ownOffer = { userId: own.userId, items: [], itemCount: 0, credits: 0 };
        this.otherOffer = { userId: other.userId, items: [], itemCount: 0, credits: 0 };
        this.phase = 'offering';
        roomBuild.cancel();
        windows.show('inventory');
        windows.show('inventory');
        return true;
    }

    applyOffers(token: number, own: TradeOffer, other: TradeOffer): void {
        if (
            token !== this.generation ||
            !['offering', 'countdown', 'confirming'].includes(this.phase) ||
            own.userId !== this.own?.userId ||
            other.userId !== this.other?.userId
        )
            return;
        this.stopCountdown();
        this.ownOffer = own;
        this.otherOffer = other;
        this.ownAccepted = false;
        this.otherAccepted = false;
        this.pending = undefined;
        this.phase = 'offering';
    }

    applyAccepted(token: number, userId: number, accepted: boolean): void {
        if (
            token !== this.generation ||
            !['offering', 'countdown', 'confirming'].includes(this.phase)
        )
            return;
        if (userId === this.own?.userId) {
            this.ownAccepted = accepted;
            if (this.pending === 'accept' || this.pending === 'unaccept')
                this.pending = undefined;
        } else if (userId === this.other?.userId) this.otherAccepted = accepted;
        else return;
        if (!accepted) {
            this.stopCountdown();
            this.phase = 'offering';
        }
    }

    applyConfirmation(token: number): void {
        if (
            token !== this.generation ||
            this.phase !== 'offering' ||
            !this.ownAccepted ||
            !this.otherAccepted
        )
            return;
        this.pending = undefined;
        this.phase = 'countdown';
        this.secondsLeft = TRADE_CONFIRM_SECONDS;
        const deadline = Date.now() + TRADE_CONFIRM_SECONDS * 1000;
        this.timers.interval(() => {
            this.secondsLeft = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            if (this.secondsLeft) return;
            this.stopCountdown();
            this.phase = 'confirming';
        }, 250);
    }

    applyRestriction(token: number, userId: number): void {
        if (
            token !== this.generation ||
            !['offering', 'countdown', 'confirming'].includes(this.phase)
        )
            return;
        if (this.own?.userId === userId) this.own = { ...this.own, canTrade: false };
        else if (this.other?.userId === userId)
            this.other = { ...this.other, canTrade: false };
        else return;
        this.stopCountdown();
        this.ownAccepted = false;
        this.otherAccepted = false;
        this.pending = undefined;
        this.phase = 'offering';
    }

    applySilver(token: number, required: number, own: number, other: number): void {
        if (
            token !== this.generation ||
            !['offering', 'countdown', 'confirming'].includes(this.phase) ||
            ![required, own, other].every(
                value => Number.isSafeInteger(value) && value >= 0,
            )
        )
            return;
        if (
            required !== this.requiredSilver ||
            own !== this.ownSilver ||
            other !== this.otherSilver
        ) {
            this.stopCountdown();
            this.ownAccepted = false;
            this.otherAccepted = false;
            this.phase = 'offering';
            this.pending = undefined;
        }
        this.requiredSilver = required;
        this.ownSilver = own;
        this.otherSilver = other;
        if (this.pending === 'silver') this.pending = undefined;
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
        return this.send({ type: 'add', itemIds: items.map(item => item.itemId) });
    }

    remove(itemId: number): boolean {
        return (
            this.canEdit &&
            !!this.ownOffer?.items.some(item => item.itemId === itemId) &&
            this.send({ type: 'remove', itemId })
        );
    }

    accept(): boolean {
        if (!this.canAccept) return false;
        const gift = !this.ownAccepted && !this.otherOffer?.items.length;
        const sent = this.send({ type: this.ownAccepted ? 'unaccept' : 'accept' });
        if (sent && gift)
            this.notice = i18n.t(
                'inventory.trading.warning.other_not_offering',
                'The other player is not offering any items. You are giving your items away.',
            );
        return sent;
    }

    confirm(): boolean {
        if (this.phase !== 'confirming' || this.pending) return false;
        if (!this.send({ type: 'confirm' })) return false;
        this.phase = 'waiting';
        return true;
    }

    changeSilver(increase: boolean): boolean {
        return (
            (increase ? this.canIncreaseSilver : this.canDecreaseSilver) &&
            this.send({ type: 'silver', increase })
        );
    }

    cancel(): void {
        if (!this.active) {
            this.reset();
            return;
        }
        if (this.phase === 'cancelling') return;
        const type = ['countdown', 'confirming', 'waiting'].includes(this.phase)
            ? 'decline'
            : 'cancel';
        this.phaseBeforeCancel = this.phase;
        if (!this.send({ type })) return;
        this.stopCountdown();
        this.phase = 'cancelling';
    }

    applyClosed(token: number, message = ''): void {
        if (token !== this.generation || !this.active) return;
        this.clearOffer();
        this.phase = 'closed';
        this.notice = message;
    }

    applyCompleted(token: number): void {
        if (
            token !== this.generation ||
            !(
                this.phase === 'waiting' ||
                (this.phase === 'cancelling' && this.phaseBeforeCancel === 'waiting')
            )
        )
            return;
        this.clearOffer();
        this.phase = 'completed';
    }

    rejectCommand(token: number, message: string): void {
        if (token !== this.generation || !this.active) return;
        this.pending = undefined;
        this.notice = message;
        if (this.phase === 'opening') this.applyClosed(token, message);
        else if (this.phase === 'waiting') this.phase = 'confirming';
        else if (this.phase === 'cancelling') {
            this.phase =
                this.phaseBeforeCancel === 'countdown'
                    ? 'offering'
                    : this.phaseBeforeCancel;
            if (this.phaseBeforeCancel === 'countdown') this.applyConfirmation(token);
        }
    }

    dismissNotice(): void {
        this.notice = '';
    }

    reset(): void {
        this.generation++;
        this.clearOffer();
        this.phase = 'idle';
        // The inventory remains open when its trading subview ends.
    }

    private composeCommand(command: TradeCommand): IOutgoingPacket<object> {
        switch (command.type) {
            case 'open':
                return new OpenTradingComposer({ roomObjectId: command.roomObjectId });
            case 'add':
                return command.itemIds.length === 1
                    ? new AddItemToTradeComposer({ itemId: command.itemIds[0] })
                    : new AddItemsToTradeComposer({ itemIds: command.itemIds });
            case 'remove':
                return new RemoveItemFromTradeComposer({ itemId: command.itemId });
            case 'accept':
                return new AcceptTradingComposer();
            case 'unaccept':
                return new UnacceptTradingComposer();
            case 'confirm':
                return new ConfirmAcceptTradingComposer();
            case 'decline':
                return new ConfirmDeclineTradingComposer();
            case 'cancel':
                return new CloseTradingComposer();
            case 'silver':
                return new SilverFeeComposer({ increase: command.increase });
        }
    }

    private send(command: TradeCommand): boolean {
        this.notice = '';
        this.pending = command.type;
        if (this.transport?.(command)) return true;
        this.pending = undefined;
        this.notice = 'The trade request could not be sent. Please try again.';
        return false;
    }

    private stopCountdown(): void {
        this.timers.disposeAll();
        this.secondsLeft = 0;
    }

    private clearOffer(): void {
        this.stopCountdown();
        this.own = undefined;
        this.other = undefined;
        this.ownOffer = undefined;
        this.otherOffer = undefined;
        this.ownAccepted = false;
        this.otherAccepted = false;
        this.requiredSilver = 0;
        this.ownSilver = 0;
        this.otherSilver = 0;
        this.pending = undefined;
        this.notice = '';
    }
}

export const trading = new TradingState();
