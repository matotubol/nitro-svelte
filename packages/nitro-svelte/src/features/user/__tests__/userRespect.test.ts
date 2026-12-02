import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    RespectAction,
    RespectStatus,
    WalletCurrencyType,
} from '@nitrodevco/nitro-api';
import {
    RespectActionComposer,
    RespectStateMessage,
    RespectNotificationMessage,
    RespectUserComposer,
    type RespectStateMessageType,
} from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { user } from '../user.state.svelte';
import { walletCurrencyName } from '../walletCurrencyName';

const send = vi.hoisted(() => vi.fn<(packet: RespectActionComposer) => void>());
vi.mock('#base/runtime/net/socket.svelte', () => ({ socket: { send } }));
function lastPacket() {
    const call = send.mock.lastCall;
    if (!call) throw new Error('Expected a respect command');
    return call[0].compose();
}

const state: RespectStateMessageType = {
    day: 30200,
    requestId: '',
    status: RespectStatus.Snapshot,
    received: 0,
    remaining: 3,
    unlimited: false,
    canRefill: false,
    refillPrice: 1000,
    dailyRespects: 3,
    currencyType: WalletCurrencyType.ActivityPoints,
    activityPointType: 0,
    secondsToReset: 1000,
    revision: 0,
};
beforeEach(() => {
    vi.useFakeTimers();
    user.reset();
    user.setUserInfo({ ...user.info, userId: 100 });
    user.respect.apply(state);
    send.mockClear();
});
afterEach(() => {
    user.reset();
    vi.useRealTimers();
});

it('decodes the state revision as a long, verifies the reset boundary and consumes the room notification', () => {
    const decode = (seconds: number, terms: number[] = []) => {
        const writer = new BinaryWriter();
        writer
            .writeString('receipt', true)
            .writeInt(1)
            .writeInt(730001)
            .writeInt(seconds)
            .writeInt(120)
            .writeInt(0)
            .writeByte(1)
            .writeByte(0)
            .writeInt(1000)
            .writeLong(0x100000002);
        for (const field of terms) writer.writeInt(field);
        const wrapper = new EvaWireDataWrapper(
            4303,
            new BinaryReader(writer.getBuffer()),
        );
        const state = new RespectStateMessage().parse(wrapper);
        expect(wrapper.bytesAvailable).toBe(false);
        return state;
    };
    expect(decode(86400)).toMatchObject({
        received: 120,
        canRefill: true,
        remaining: 0,
        revision: 0x100000002,
        refillPrice: 1000,
        dailyRespects: 3,
        currencyType: WalletCurrencyType.ActivityPoints,
        activityPointType: 0,
    });
    expect(decode(60, [8, 3, -1])).toMatchObject({
        dailyRespects: 8,
        currencyType: WalletCurrencyType.Emeralds,
        activityPointType: -1,
    });
    for (const invalid of [
        [8],
        [8, 2],
        [0, 4, 0],
        [8, 0, -1],
        [8, 5, 0],
        [8, 1, 0],
        [8, 4, -1],
        [8, 2, -1, 10],
    ])
        expect(() => decode(60, invalid)).toThrow(RangeError);
    expect(() => decode(0)).toThrow(RangeError);
    const writer = new BinaryWriter();
    writer.writeInt(201).writeInt(3166);
    expect(
        new RespectNotificationMessage().parse(
            new EvaWireDataWrapper(486, new BinaryReader(writer.getBuffer())),
        ),
    ).toEqual({ userId: 201, respectTotal: 3166 });
});

it('uses the account id and waits for a committed response before spending the daily allowance', () => {
    expect(outgoingHeaderOf(RespectUserComposer)).toBe(3377);
    expect(outgoingHeaderOf(RespectActionComposer)).toBe(4303);
    for (const id of [100, 0, -1, 1.5, 0x80000000])
        expect(user.giveRespect(id)).toBe(false);
    expect(user.giveRespect(200)).toBe(true);
    expect(user.giveRespect(200)).toBe(false);
    const [kind, target, day, requestId] = lastPacket();
    expect([kind, target, day]).toEqual([RespectAction.Give, 200, state.day]);
    expect(user.info.respectLeft).toBe(3);
    user.respect.apply({
        ...state,
        requestId: String(requestId),
        status: RespectStatus.Granted,
        remaining: 2,
        revision: 2,
    });
    expect(user.info.respectLeft).toBe(2);
    user.respect.apply(state);
    expect(user.info.respectLeft).toBe(2);
});

it('requires a refill confirmation and retains its request id after a lost reply', () => {
    expect(user.respect.offerRefill()).toBe(false);
    user.respect.apply({ ...state, remaining: 0, canRefill: true, revision: 6 });
    expect(user.respect.offerRefill()).toBe(true);
    expect(send).not.toHaveBeenCalled();
    user.respect.confirmRefill();
    const command = lastPacket();
    expect(command.slice(0, 3)).toEqual([RespectAction.Refill, 0, state.day]);
    expect(command.slice(4)).toEqual([3, WalletCurrencyType.ActivityPoints, 0, 1000]);
    vi.advanceTimersByTime(10001);
    expect(user.respect.issue).toBe('timeout');
    user.respect.apply({
        ...state,
        remaining: 0,
        canRefill: true,
        dailyRespects: 5,
        refillPrice: 24,
        revision: 6,
    });
    user.respect.retry();
    expect(lastPacket()).toEqual(command);
    user.respect.apply({
        ...state,
        requestId: String(command[3]),
        status: RespectStatus.Granted,
        remaining: 3,
        revision: 7,
    });
    expect(user.info.respectLeft).toBe(3);
    expect(user.respect.offerRefill()).toBe(false);
});

it('requires fresh consent when either the quoted terms or server price change', () => {
    const offer = { ...state, canRefill: true, remaining: 0 };
    user.respect.apply(offer);
    expect(user.respect.offerRefill()).toBe(true);
    user.respect.apply({
        ...offer,
        dailyRespects: 8,
        currencyType: WalletCurrencyType.Silver,
        activityPointType: -1,
        refillPrice: 20,
    });
    user.respect.confirmRefill();
    expect(send).not.toHaveBeenCalled();
    expect(user.respect.issue).toBe(RespectStatus.PriceChanged);
    expect(user.respect.offerRefill()).toBe(true);
    user.respect.confirmRefill();
    const command = lastPacket();
    expect(command.slice(4)).toEqual([8, WalletCurrencyType.Silver, -1, 20]);

    user.respect.apply({
        ...offer,
        requestId: String(command[3]),
        status: RespectStatus.PriceChanged,
        refillPrice: 0,
    });
    user.respect.retry();
    expect(send).toHaveBeenCalledTimes(1);
    expect(user.respect.offerRefill()).toBe(true);
    user.respect.confirmRefill();
    expect(lastPacket()[3]).not.toBe(command[3]);
    expect(lastPacket().slice(4)).toEqual([3, WalletCurrencyType.ActivityPoints, 0, 0]);
});

it('names each wallet and preserves custom activity-point ids in the fallback', () => {
    expect(walletCurrencyName(WalletCurrencyType.Credits)).toBe('Credits');
    expect(walletCurrencyName(WalletCurrencyType.Silver)).toBe('Silver');
    expect(walletCurrencyName(WalletCurrencyType.Emeralds)).toBe('Emeralds');
    expect(walletCurrencyName(WalletCurrencyType.ActivityPoints, 0)).toBe('Duckets');
    expect(walletCurrencyName(WalletCurrencyType.ActivityPoints, 5)).toBe('Diamonds');
    expect(walletCurrencyName(WalletCurrencyType.ActivityPoints, 87)).toBe(
        'Currency 87',
    );
});

it('allows unlimited giving, refreshes once at the day boundary and clears timers on logout', () => {
    user.respect.apply({ ...state, remaining: 0, unlimited: true, secondsToReset: 1 });
    expect(user.respect.offerRefill()).toBe(false);
    expect(user.giveRespect(200)).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(lastPacket()).toEqual([RespectAction.Read, 0, 0, '']);
    user.reset();
    send.mockClear();
    vi.advanceTimersByTime(60000);
    expect(send).not.toHaveBeenCalled();
});
