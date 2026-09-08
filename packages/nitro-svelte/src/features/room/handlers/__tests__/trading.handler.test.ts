import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import {
    TradingOpenEventMessage,
    TradingItemListEventMessage,
    TradingAcceptEventMessage,
    TradingOtherNotAllowedEventMessage,
    TradingOpenFailedEventMessage,
    OpenTradingComposer,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/runtime/config/config.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { incomingHeaderOf } from '#base/runtime/net/packetRegistry';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import type { WireValue } from '#base/runtime/net/wireCodec';
import { trading } from '../../trading/trading.state.svelte';
import { mountTradingHandlers } from './tradingHarness.svelte';

const session = vi.hoisted(() => ({
    epoch: 1,
    send: vi.fn(),
    subscriptions: new Map<unknown, (data: object) => void>(),
}));
vi.mock('#base/runtime/net/socket.svelte', () => ({
    socket: {
        phase: 'ready',
        get epoch() {
            return session.epoch;
        },
        send: session.send,
        subscribe: (type: unknown, handler: (data: object) => void) => {
            session.subscriptions.set(type, handler);
            return () => session.subscriptions.delete(type);
        },
    },
}));
vi.mock('#base/features/user/api', () => ({
    user: { userId: 10, info: { name: 'Me' } },
    wallet: { silver: 100 },
}));
vi.mock('#base/features/room/room.state.svelte', () => ({
    room: { id: 99, isInRoom: true },
}));
vi.mock('#base/features/room/roomBuild.state.svelte', () => ({
    roomBuild: { cancel: vi.fn() },
}));
vi.mock('#base/features/room/roomUnits.state.svelte', () => ({
    roomUnits: { all: [{ webId: 20, name: 'Peer' }] },
}));
let dispose: (() => void) | undefined;
const emit = <T extends object>(
    type: IncomingPacketConstructor<T>,
    values: WireValue[],
) => {
    const wrapper = decodePackets(encodePacket(incomingHeaderOf(type)!, values))
        .wrappers[0];
    session.subscriptions.get(type)?.(new type().parse(wrapper));
};
const mount = (enabled: boolean) => {
    config.set({ 'trading.protocol.enabled': enabled });
    dispose = mountTradingHandlers();
    flushSync();
};
beforeEach(() => {
    session.send.mockClear();
    trading.reset();
});
afterEach(() => {
    dispose?.();
    dispose = undefined;
    trading.reset();
    config.set({});
});

describe('Room trading session adapter', () => {
    it.each([
        [200, 100],
        [200, 0],
        [0, 100],
    ])(
        'blocks an incoming %i versus %i independent-item offer without hiding excess items',
        (ownCount, peerCount) => {
            mount(true);
            emit(TradingOpenEventMessage, [10, 1, 20, 1]);
            const records = (count: number, offset: number): WireValue[] =>
                Array.from({ length: count }, (_, i): WireValue[] => [
                    offset + i,
                    's',
                    offset + i,
                    offset + i,
                    1,
                    false,
                    0,
                    '0',
                    0,
                    0,
                    0,
                    0,
                ]).flat();
            emit(TradingItemListEventMessage, [
                10,
                ownCount,
                ...records(ownCount, 1001),
                ownCount,
                0,
                20,
                peerCount,
                ...records(peerCount, 2001),
                peerCount,
                0,
            ]);
            expect(trading.ownOffer?.items).toEqual([]);
            expect(trading.otherOffer?.items).toEqual([]);
            expect(trading.canAccept).toBe(false);
            expect(trading.confirm()).toBe(false);
            expect(trading.notice).toContain('cannot be displayed safely');
            expect(session.send).not.toHaveBeenCalled();
        },
    );
    it('enables Turbo trading by default and sends the room-object target', () => {
        config.set({});
        dispose = mountTradingHandlers();
        flushSync();
        expect(trading.requestOpen(2)).toBe(true);
        expect(session.send.mock.lastCall?.[0]).toBeInstanceOf(OpenTradingComposer);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([2]);
    });
    it('has no subscriptions or outgoing packets when explicitly disabled', () => {
        mount(false);
        expect(session.subscriptions.size).toBe(0);
        expect(trading.requestOpen(2)).toBe(false);
        expect(session.send).not.toHaveBeenCalled();
    });
    it('sends the room-object target and normalizes reversed participant order', () => {
        mount(true);
        expect(trading.requestOpen(2)).toBe(true);
        expect(session.send.mock.lastCall?.[0]).toBeInstanceOf(OpenTradingComposer);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([2]);
        emit(TradingOpenEventMessage, [20, 1, 10, 1]);
        expect(trading.own?.userId).toBe(10);
        expect(trading.other?.name).toBe('Peer');
        emit(TradingItemListEventMessage, [20, 0, 0, 7, 10, 0, 0, 0]);
        expect(trading.otherOffer?.credits).toBe(7);
        expect(trading.ownOffer?.credits).toBe(0);
        emit(TradingOtherNotAllowedEventMessage, []);
        expect(trading.other?.canTrade).toBe(false);
    });
    it('ignores old room/connection updates and releases every subscription', () => {
        mount(true);
        emit(TradingOpenEventMessage, [10, 1, 20, 1]);
        roomScope.reset();
        emit(TradingAcceptEventMessage, [10, 1]);
        expect(trading.ownAccepted).toBe(false);
        emit(TradingOpenEventMessage, [10, 1, 20, 1]);
        session.epoch++;
        emit(TradingAcceptEventMessage, [10, 1]);
        expect(trading.ownAccepted).toBe(false);
        dispose?.();
        dispose = undefined;
        expect(session.subscriptions.size).toBe(0);
        expect(trading.active).toBe(false);
    });
    it('shows an opening failure and supports disabling the adapter during a trade', () => {
        mount(true);
        trading.requestOpen(2);
        emit(TradingOpenFailedEventMessage, [8, 'Peer']);
        expect(trading.phase).toBe('closed');
        expect(trading.notice).toBeTruthy();
        trading.reset();
        emit(TradingOpenEventMessage, [10, 1, 20, 1]);
        config.set({ 'trading.protocol.enabled': false });
        flushSync();
        expect(session.subscriptions.size).toBe(0);
        expect(trading.phase).toBe('idle');
    });
});
