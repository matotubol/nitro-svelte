import {
    RespectAction,
    RespectStatus,
    type RespectRefillQuote,
} from '@nitrodevco/nitro-api';
import {
    RespectActionComposer,
    type RespectActionComposerType,
    type RespectStateMessageType,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { socket } from '#base/runtime/net/socket.svelte';
import { createRequestId } from '#base/runtime/session/requestId';

export class PlayerRespectState {
    day = $state(0);
    unlimited = $state(false);
    canRefill = $state(false);
    busy = $state(false);
    confirmation = $state.raw<RespectRefillQuote>();
    issue = $state<RespectStatus | 'timeout'>();
    private revision = -1;
    private pending?: RespectActionComposerType;
    private quote?: RespectRefillQuote;
    private responseTimer = new TimerBag();
    private dayTimer = new TimerBag();

    constructor(
        private readonly playerId: () => number,
        private readonly remaining: () => number,
        private readonly setCounters: (received: number, remaining: number) => void,
    ) {}

    apply(data: RespectStateMessageType): void {
        const matches = !!this.pending && this.pending.requestId === data.requestId;
        if (
            data.day > this.day ||
            (data.day === this.day && data.revision >= this.revision)
        ) {
            const offered = this.confirmation;
            if (this.day !== data.day || !data.canRefill || data.unlimited)
                this.confirmation = undefined;
            else if (
                offered &&
                (offered.dailyRespects !== data.dailyRespects ||
                    offered.currencyType !== data.currencyType ||
                    offered.activityPointType !== data.activityPointType ||
                    offered.refillPrice !== data.refillPrice)
            ) {
                this.confirmation = undefined;
                this.issue = RespectStatus.PriceChanged;
            }
            this.day = data.day;
            this.revision = data.revision;
            this.unlimited = data.unlimited;
            this.canRefill = data.canRefill;
            this.quote = {
                dailyRespects: data.dailyRespects,
                currencyType: data.currencyType,
                activityPointType: data.activityPointType,
                refillPrice: data.refillPrice,
            };
            this.setCounters(data.received, data.remaining);
            this.dayTimer.disposeAll();
            this.dayTimer.timeout(
                () => this.refreshDay(),
                Math.max(1, data.secondsToReset) * 1000,
            );
        }
        if (!matches) return;
        this.responseTimer.disposeAll();
        this.busy = false;
        if (data.status === RespectStatus.Unresolved) {
            this.issue = 'timeout';
            return;
        }
        this.pending = undefined;
        this.issue = data.status === RespectStatus.Granted ? undefined : data.status;
    }
    private refreshDay(): void {
        this.canRefill = false;
        this.confirmation = undefined;
        socket.send(
            new RespectActionComposer({
                action: RespectAction.Read,
                targetId: 0,
                day: 0,
                requestId: '',
            }),
        );
        // A missed reply must not leave an open hotel session on yesterday's allowance.
        this.dayTimer.disposeAll();
        this.dayTimer.timeout(() => this.refreshDay(), 15000);
    }
    give(targetId: number): boolean {
        if (
            !Number.isInteger(targetId) ||
            targetId <= 0 ||
            targetId > 0x7fffffff ||
            targetId === this.playerId() ||
            !this.day ||
            this.pending ||
            (!this.unlimited && this.remaining() <= 0)
        )
            return false;
        this.send({
            action: RespectAction.Give,
            targetId,
            day: this.day,
            requestId: createRequestId(),
        });
        return true;
    }
    offerRefill(): boolean {
        if (!this.quote || !this.canRefill || this.pending || this.unlimited)
            return false;
        this.issue = undefined;
        this.confirmation = this.quote;
        return true;
    }
    confirmRefill(): void {
        const quote = this.confirmation;
        if (!quote || !this.canRefill || this.pending) return;
        this.confirmation = undefined;
        this.send({
            action: RespectAction.Refill,
            quote,
            targetId: 0,
            day: this.day,
            requestId: createRequestId(),
        });
    }
    retry(): void {
        if (this.pending && !this.busy) this.send(this.pending);
    }
    private send(command: RespectActionComposerType): void {
        this.pending = command;
        this.busy = true;
        this.issue = undefined;
        this.responseTimer.disposeAll();
        this.responseTimer.timeout(() => {
            this.busy = false;
            this.issue = 'timeout';
        }, 10000);
        socket.send(new RespectActionComposer(command));
    }
    dismiss(): void {
        this.confirmation = undefined;
        this.issue = undefined;
        if (!this.busy) this.pending = undefined;
    }
    reset(): void {
        this.dayTimer.disposeAll();
        this.responseTimer.disposeAll();
        this.day = 0;
        this.revision = -1;
        this.quote = undefined;
        this.canRefill = false;
        this.unlimited = false;
        this.busy = false;
        this.pending = undefined;
        this.confirmation = undefined;
        this.issue = undefined;
    }
}
