import { RespectAction, RespectStatus } from '@nitrodevco/nitro-api';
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
    price = $state(0);
    busy = $state(false);
    confirmation = $state(false);
    issue = $state<RespectStatus | 'timeout'>();
    private revision = -1;
    private pending?: RespectActionComposerType;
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
            if (this.day !== data.day) this.confirmation = false;
            this.day = data.day;
            this.revision = data.revision;
            this.unlimited = data.unlimited;
            this.canRefill = data.canRefill;
            this.price = data.refillPrice;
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
        this.confirmation = false;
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
        if (!this.canRefill || this.pending || this.unlimited) return false;
        this.confirmation = true;
        return true;
    }
    confirmRefill(): void {
        if (!this.confirmation || !this.canRefill || this.pending) return;
        this.confirmation = false;
        this.send({
            action: RespectAction.Refill,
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
        this.confirmation = false;
        this.issue = undefined;
        if (!this.busy) this.pending = undefined;
    }
    reset(): void {
        this.dayTimer.disposeAll();
        this.responseTimer.disposeAll();
        this.day = 0;
        this.revision = -1;
        this.price = 0;
        this.canRefill = false;
        this.unlimited = false;
        this.busy = false;
        this.pending = undefined;
        this.confirmation = false;
        this.issue = undefined;
    }
}
