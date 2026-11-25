import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TradeAction, TradeActionResult, TradeStage } from '@nitrodevco/nitro-api';
import type { ITradingItem } from '@nitrodevco/nitro-api';
import type { TradeStateMessageType } from '@nitrodevco/nitro-packets';
import { connectionScope, roomScope } from '#base/runtime/session/scopes';
import { item } from '#base/features/inventory/__tests__/inventoryFixtures';
import { TradingState } from '../trading.state.svelte';
import type { TradeCommand, TradeContext } from '../tradingModel';
import { forgetTrade, recoverTrade, tradeScope } from '../tradeRecovery';

const id = 'd01f1f30-ec96-482a-8588-62d23a0746a1';
const later = 'd01f1f30-ec96-482a-8588-62d23a0746a2';
const first = {
    playerId: 10,
    name: 'Alice',
    accepted: false,
    confirmed: false,
    items: [],
};
const second = { ...first, playerId: 20, name: 'Bob' };
const start: TradeStateMessageType = {
    tradeId: id,
    roomId: 99,
    revision: 0,
    stateVersion: 1,
    stage: TradeStage.Offering,
    requestId: '',
    result: TradeActionResult.Applied,
    first,
    second,
};
const furniture = (id: number): ITradingItem => ({
    ...item(id),
    roomItemId: id,
    creationYear: 2026,
    creationDay: 7,
    creationMonth: 9,
});
const offer = {
    ...start,
    revision: 1,
    stateVersion: 2,
    first: { ...first, items: [furniture(31)] },
};
const review = {
    ...offer,
    stateVersion: 4,
    stage: TradeStage.Confirming,
    first: { ...offer.first, accepted: true },
    second: { ...second, accepted: true },
};
const close = {
    ...start,
    stage: TradeStage.Closed,
    stateVersion: 10,
    result: TradeActionResult.Closed,
};
const disposers: (() => void)[] = [];
const client = (playerId: number) => {
    const context: TradeContext = {
        playerId,
        epoch: 1,
        roomId: 99,
        server: 'test-hotel',
    };
    const state = new TradingState();
    const sent: TradeCommand[] = [];
    disposers.push(
        state.attachTransport(
            command => {
                sent.push(command);
                return true;
            },
            () => context,
        ),
    );
    const action = () => {
        const last = sent.at(-1);
        if (last?.type !== 'action') throw new Error('Expected a trade action');
        return last;
    };
    return { state, sent, action, context };
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
    for (const dispose of disposers.splice(0)) dispose();
    for (const player of [10, 20]) forgetTrade(tradeScope('test-hotel', player));
    vi.useRealTimers();
});

describe('authoritative trade projections', () => {
    it('keeps both players on the same offer through an edit, stale confirm, duplicate snapshot and lost completion', () => {
        const alice = client(10),
            bob = client(20);
        for (const c of [alice, bob]) {
            c.state.apply(start);
            c.state.apply(offer);
            c.state.apply(review);
        }
        vi.advanceTimersByTime(3000);
        expect(alice.state.confirm()).toBe(true);
        const obsolete = alice.action();
        expect(obsolete).toMatchObject({
            tradeId: id,
            peerId: 20,
            reviewRevision: 1,
            action: TradeAction.Confirm,
        });
        const changed = {
            ...offer,
            revision: 2,
            stateVersion: 5,
            second: { ...second, items: [furniture(32)] },
        };
        bob.state.apply(changed);
        alice.state.apply({
            ...changed,
            requestId: obsolete.requestId,
            result: TradeActionResult.StaleRevision,
        });
        alice.state.apply(review);
        expect(alice.state.phase).toBe('offering');
        expect(alice.state.notice).toContain('changed');
        expect(alice.state.otherOffer?.items[0].itemId).toBe(32);
        expect(bob.state.ownOffer?.items[0].itemId).toBe(32);
        expect(alice.state.confirm()).toBe(false);
        const newReview = {
            ...changed,
            stateVersion: 6,
            stage: TradeStage.Confirming,
            first: { ...changed.first, accepted: true },
            second: { ...changed.second, accepted: true },
        };
        alice.state.apply(newReview);
        bob.state.apply(newReview);
        vi.advanceTimersByTime(3000);
        alice.state.confirm();
        bob.state.confirm();
        expect(bob.action()).toMatchObject({
            reviewRevision: 2,
            action: TradeAction.Confirm,
        });
        alice.state.apply({
            ...newReview,
            stateVersion: 8,
            stage: TradeStage.Completed,
            result: TradeActionResult.Completed,
        });
        expect(alice.state.phase).toBe('completed');
        connectionScope.reset();
        const reconnect = client(20);
        reconnect.state.restore(20);
        expect(reconnect.action()).toMatchObject({
            action: TradeAction.Status,
            tradeId: id,
            peerId: 10,
            itemIds: [],
        });
        reconnect.state.apply({
            ...start,
            roomId: 0,
            stateVersion: 0,
            stage: TradeStage.Completed,
            result: TradeActionResult.Completed,
            requestId: reconnect.action().requestId,
        });
        expect(reconnect.state.phase).toBe('completed');
        expect(reconnect.sent).toHaveLength(1);
    });
    it('recovers lost action replies by checking status without repeating consent or edits', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(offer);
        c.state.accept();
        expect(c.action().action).toBe(TradeAction.Lock);
        expect(c.state.ownAccepted).toBe(false);
        vi.advanceTimersByTime(5000);
        expect(c.action().action).toBe(TradeAction.Status);
        c.state.apply({
            ...offer,
            requestId: c.action().requestId,
            stateVersion: 3,
            first: { ...offer.first, accepted: true },
        });
        expect(c.state.ownAccepted).toBe(true);
        expect(c.state.pending).toBeUndefined();
        vi.advanceTimersByTime(20000);
        expect(c.sent).toHaveLength(2);
    });
    it('keeps an accepted offer locked on rejection and expires old countdowns after consent is withdrawn', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(offer);
        c.state.apply(review);
        vi.advanceTimersByTime(1000);
        c.state.apply({ ...offer, revision: 2, stateVersion: 5 });
        vi.advanceTimersByTime(4000);
        expect(c.state.confirm()).toBe(false);
        c.state.apply({
            ...offer,
            revision: 2,
            stateVersion: 6,
            second: { ...second, accepted: true },
        });
        c.state.remove(31);
        c.state.apply({
            ...offer,
            revision: 2,
            stateVersion: 6,
            second: { ...second, accepted: true },
            requestId: c.action().requestId,
            result: TradeActionResult.ItemUnavailable,
        });
        expect(c.state.otherAccepted).toBe(true);
        expect(c.state.pending).toBeUndefined();
    });
    it('ignores delayed terminal and open snapshots from an earlier trade or visit', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(close);
        c.state.apply(start);
        expect(c.state.phase).toBe('closed');
        c.state.apply({ ...start, tradeId: later });
        c.state.apply(close);
        expect(c.state.phase).toBe('offering');
        roomScope.reset();
        c.state.apply({ ...start, tradeId: later });
        expect(c.state.phase).toBe('idle');
    });
    it('shows unresolved settlement until an authoritative terminal result and isolates the recovery by player', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(review);
        vi.advanceTimersByTime(3000);
        c.state.confirm();
        c.state.apply({
            ...review,
            stage: TradeStage.Settling,
            result: TradeActionResult.Pending,
            stateVersion: 5,
            requestId: c.action().requestId,
        });
        expect(c.state.phase).toBe('settling');
        c.state.cancel();
        expect(c.sent).toHaveLength(1);
        connectionScope.reset();
        const otherAccount = client(20);
        otherAccount.state.restore(20);
        expect(otherAccount.sent).toHaveLength(0);
        const resumed = client(10);
        resumed.state.restore(10);
        resumed.state.apply({
            ...close,
            roomId: 0,
            stateVersion: 0,
            requestId: resumed.action().requestId,
            result: TradeActionResult.SettlementRefused,
        });
        expect(resumed.state.notice).toContain('refused');
        resumed.state.reset();
        resumed.state.restore(10);
        expect(resumed.sent).toHaveLength(1);
    });
});

describe('trade opening correlation', () => {
    it('clears the recovery handle after the server explicitly refuses a confirmation', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(review);
        vi.advanceTimersByTime(3000);
        c.state.confirm();
        const scope = tradeScope('test-hotel', 10);
        expect(recoverTrade(scope)?.tradeId).toBe(id);
        c.state.apply({
            ...review,
            revision: 2,
            stateVersion: 6,
            requestId: c.action().requestId,
            result: TradeActionResult.StaleRevision,
        });
        expect(c.state.notice).toContain('changed');
        expect(recoverTrade(scope)).toBeUndefined();
    });
    it('retries only the same still-pending invitation, then reports an unknown outcome', () => {
        const c = client(10);
        c.state.requestOpen(3, 20);
        vi.advanceTimersByTime(5000);
        expect(c.sent).toHaveLength(2);
        expect(c.sent[1]).toEqual(c.sent[0]);
        vi.advanceTimersByTime(5000);
        expect(c.state.notice).toContain('Could not verify');
        expect(c.state.phase).toBe('closed');
        c.state.requestOpen(3, 20);
        c.state.cancel();
        vi.advanceTimersByTime(10000);
        expect(c.sent).toHaveLength(3);
    });

    it('restores an already edited trade from a matching opening re-ack', () => {
        const c = client(10);
        c.state.requestOpen(2, 20);
        vi.advanceTimersByTime(5000);
        const retried = c.sent[1];
        if (retried.type !== 'open') throw new Error('Expected the opening replay');
        c.state.apply({
            ...offer,
            requestId: retried.requestId,
            second: { ...second, items: [furniture(32)] },
        });
        expect(c.state.phase).toBe('offering');
        expect(c.state.otherOffer?.items[0].itemId).toBe(32);
        expect(c.state.accept()).toBe(true);
        expect(c.action().reviewRevision).toBe(1);
    });

    it('cancels an in-flight opening only after receiving the matching trade ID', () => {
        const c = client(10);
        c.state.requestOpen(3, 20);
        const command = c.sent[0];
        if (command.type !== 'open') throw new Error('Expected an opening');
        c.state.cancel();
        expect(c.state.phase).toBe('cancelling');
        c.state.apply({ ...start, requestId: command.requestId });
        expect(c.action()).toMatchObject({
            action: TradeAction.Cancel,
            tradeId: id,
            peerId: 20,
        });
        expect(c.state.phase).toBe('cancelling');
        c.state.apply({ ...close, requestId: c.action().requestId });
        expect(c.state.phase).toBe('closed');
    });
});

describe('trade warnings', () => {
    it('keeps a one-sided gift warning through a successful lock reply', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(offer);
        expect(c.state.accept()).toBe(true);
        c.state.apply({
            ...offer,
            first: { ...offer.first, accepted: true },
            stateVersion: 3,
            requestId: c.action().requestId,
        });
        expect(c.state.noticeDialog?.kind).toBe('gift');

        c.state.apply({
            ...offer,
            second: { ...second, items: [furniture(32)] },
            revision: 2,
            stateVersion: 4,
        });
        expect(c.state.noticeDialog).toBeUndefined();
    });

    it('keeps trade acceptance gated until the name warning is read and dismissed', () => {
        const c = client(10);
        c.state.apply(start);
        c.state.apply(offer);
        c.state.showNameWarning({
            name: 'Bob',
            roomMatches: ['B0b'],
            friendMatches: [],
        });
        expect(c.state.canAccept).toBe(false);
        expect(c.state.canCancel).toBe(true);

        vi.advanceTimersByTime(5999);
        c.state.dismissNameWarning();
        expect(c.state.nameWarning).toBeDefined();
        vi.advanceTimersByTime(1);
        c.state.dismissNameWarning();
        expect(c.state.canAccept).toBe(true);

        c.state.showNameWarning({
            name: 'Bob',
            roomMatches: [],
            friendMatches: ['B0b'],
        });
        c.state.apply(close);
        expect(c.state.nameWarning).toBeUndefined();
        expect(c.state.noticeDialog?.kind).toBe('alert');
    });
});
