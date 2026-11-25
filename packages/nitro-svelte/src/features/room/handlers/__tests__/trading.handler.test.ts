import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import {
    AvatarGenderType,
    RoomObjectUserType,
    TradeAction,
    TradeStage,
} from '@nitrodevco/nitro-api';
import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import {
    TradeStateMessage,
    TradeActionComposer,
    TradingOpenFailedEventMessage,
    OpenTradingComposer,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/runtime/config/config.state.svelte';
import { roomScope } from '#base/runtime/session/scopes';
import { incomingHeaderOf } from '#base/runtime/net/packetRegistry';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import type { WireValue } from '#base/runtime/net/wireCodec';
import { trading } from '../../trading/trading.state.svelte';
import { roomUnits } from '../../roomUnits.state.svelte';
import { mountTradingHandlers } from './tradingHarness.svelte';

const session = vi.hoisted(() => ({
    epoch: 1,
    send: vi.fn(),
    subscriptions: new Map<unknown, (data: object) => void>(),
}));
vi.mock('#base/runtime/net/socket.svelte', () => ({
    socket: {
        phase: 'ready',
        serverUrl: 'ws://test-hotel',
        get epoch() {
            return session.epoch;
        },
        send: session.send,
        subscribe: (type: unknown, fn: (data: object) => void) => {
            session.subscriptions.set(type, fn);
            return () => session.subscriptions.delete(type);
        },
    },
}));
vi.mock('#base/features/user/api', () => ({ user: { userId: 20 } }));
vi.mock('#base/features/room/room.state.svelte', () => ({
    room: { id: 99, isInRoom: true },
}));
vi.mock('#base/features/room/roomBuild.state.svelte', () => ({
    roomBuild: { cancel: vi.fn() },
}));
let dispose: (() => void) | undefined;
let tradeId: string;
const emit = <T extends object>(
    type: IncomingPacketConstructor<T>,
    fields: WireValue[],
) => {
    const wrapper = decodePackets(encodePacket(incomingHeaderOf(type)!, fields))
        .wrappers[0];
    session.subscriptions.get(type)?.(new type().parse(wrapper));
};
const fields = (
    rev: number,
    version: number,
    firstItems: WireValue[][] = [],
    secondItems: WireValue[][] = [],
): WireValue[] => [
    tradeId,
    99,
    rev,
    version,
    TradeStage.Offering,
    '',
    0,
    10,
    'Peer',
    false,
    false,
    firstItems.length,
    ...firstItems.flat(),
    20,
    'Me',
    false,
    false,
    secondItems.length,
    ...secondItems.flat(),
];
const records = (n: number, offset: number): WireValue[][] =>
    Array.from({ length: n }, (_, i) => [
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
    ]);
const mount = (enabled = true) => {
    config.set({ 'trading.protocol.enabled': enabled });
    dispose = mountTradingHandlers();
    flushSync();
};
beforeEach(() => {
    session.send.mockClear();
    session.epoch++;
    tradeId = crypto.randomUUID();
    trading.reset();
});
afterEach(() => {
    dispose?.();
    trading.reset();
    roomUnits.reset();
    config.set({});
});
describe('room trade session adapter', () => {
    it.each([
        [200, 100],
        [200, 0],
        [0, 100],
    ])(
        'refuses %i and %i ungrouped items that cannot be displayed in nine slots',
        (n, m) => {
            mount();
            emit(TradeStateMessage, fields(0, 1));
            emit(TradeStateMessage, fields(1, 2, records(n, 1000), records(m, 2000)));
            expect(trading.ownOffer?.items).toEqual([]);
            expect(trading.otherOffer?.items).toEqual([]);
            expect(trading.canAccept).toBe(false);
            expect(trading.confirm()).toBe(false);
            expect(trading.notice).toContain('cannot be displayed safely');
        },
    );
    it('opens by room-object ID, derives the viewer side from the account, then sends a revision-bound action', () => {
        mount();
        expect(trading.requestOpen(2, 10)).toBe(true);
        expect(session.send.mock.lastCall?.[0]).toBeInstanceOf(OpenTradingComposer);
        const requestId: string = session.send.mock.lastCall?.[0].compose()[3];
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([
            99,
            2,
            10,
            requestId,
        ]);
        const stale = fields(0, 1);
        stale[5] = crypto.randomUUID();
        emit(TradeStateMessage, stale);
        expect(trading.phase).toBe('opening');
        const wrongPeer = fields(0, 1);
        wrongPeer[5] = requestId;
        wrongPeer[7] = 9;
        emit(TradeStateMessage, wrongPeer);
        expect(trading.phase).toBe('opening');
        const opened = fields(0, 1);
        opened[5] = requestId;
        emit(TradeStateMessage, opened);
        emit(TradeStateMessage, fields(1, 2, records(1, 1000)));
        expect(trading.other?.name).toBe('Peer');
        expect(trading.own?.userId).toBe(20);
        expect(trading.accept()).toBe(true);
        expect(session.send.mock.lastCall?.[0]).toBeInstanceOf(TradeActionComposer);
        expect(session.send.mock.lastCall?.[0].compose()).toEqual([
            tradeId,
            10,
            1,
            expect.any(String),
            TradeAction.Lock,
            0,
        ]);
    });
    it('ignores old visit updates and disposes every subscription', () => {
        mount();
        emit(TradeStateMessage, fields(0, 1));
        roomScope.reset();
        emit(TradeStateMessage, fields(1, 2));
        expect(trading.phase).toBe('idle');
        tradeId = crypto.randomUUID();
        emit(TradeStateMessage, fields(0, 1));
        session.epoch++;
        emit(TradeStateMessage, fields(1, 2, records(1, 1000)));
        expect(trading.canAccept).toBe(false);
        dispose?.();
        dispose = undefined;
        expect(session.subscriptions.size).toBe(0);
    });
    it('surfaces a refusal to open and disables packet subscriptions when configured', () => {
        mount();
        trading.requestOpen(2, 10);
        emit(TradingOpenFailedEventMessage, [crypto.randomUUID(), 8, 'Peer']);
        expect(trading.phase).toBe('opening');
        const requestId: string = session.send.mock.lastCall?.[0].compose()[3];
        emit(TradingOpenFailedEventMessage, [requestId, 8, 'Peer']);
        expect(trading.phase).toBe('closed');
        expect(trading.noticeDialog?.kind).toBe('alert');
        trading.requestOpen(2, 10);
        const nextId: string = session.send.mock.lastCall?.[0].compose()[3];
        emit(TradingOpenFailedEventMessage, [nextId, 2, 'Peer']);
        expect(trading.noticeDialog).toMatchObject({
            kind: 'openFailure',
            message: expect.stringContaining('cannot trade'),
        });
        config.set({ 'trading.protocol.enabled': false });
        flushSync();
        expect(session.subscriptions.size).toBe(0);
        expect(trading.requestOpen(2, 10)).toBe(false);
    });

    it('raises the similar-name dialog once for an accepted trade with a matching room player', () => {
        mount();
        roomUnits.addUnits([
            {
                objectId: 3,
                webId: 30,
                name: 'Pe.er',
                motto: '',
                figure: '',
                gender: AvatarGenderType.Male,
                userType: RoomObjectUserType.User,
            },
        ]);
        emit(TradeStateMessage, fields(0, 1));
        expect(trading.nameWarning).toMatchObject({
            name: 'Peer',
            roomMatches: ['Pe.er'],
        });
        const warning = trading.nameWarning;
        emit(TradeStateMessage, fields(1, 2, records(1, 1000)));
        expect(trading.nameWarning).toBe(warning);
        expect(trading.canAccept).toBe(false);
    });
});
