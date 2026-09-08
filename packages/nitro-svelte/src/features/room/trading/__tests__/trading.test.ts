import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    FurnitureSpecialType,
    FurnitureTypeEnum,
    LegacyDataType,
    StringDataType,
} from '@nitrodevco/nitro-api';
import { roomScope, connectionScope } from '#base/runtime/session/scopes';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { wallet } from '#base/features/user/api';
import { trading } from '../trading.state.svelte';
import { canOfferFurniture, tradeGroups } from '../tradingModel';
import type { TradeFurniture, TradeTransport } from '../tradingModel';

const furniture = (
    id: number,
    overrides: Partial<TradeFurniture> = {},
): TradeFurniture => ({
    itemId: id,

    spriteId: 10,
    type: FurnitureTypeEnum.Floor,
    category: FurnitureSpecialType.Default,
    stuffData: new LegacyDataType(),
    isGroupable: true,
    isTradeable: true,
    isWallItem: false,
    ...overrides,
});
const own = { userId: 1, name: 'Me', canTrade: true };
const other = { userId: 2, name: 'Peer', canTrade: true };
const send = vi.fn<TradeTransport>(() => true);
let detach: (() => void) | undefined;
const token = () => trading.visitToken;
const open = () => {
    detach = trading.attachTransport(send);
    expect(trading.applyOpen(token(), own, other)).toBe(true);
};
const offers = (items = [furniture(1)]) =>
    trading.applyOffers(
        token(),
        { userId: 1, items, itemCount: items.length, credits: 0 },
        { userId: 2, items: [], itemCount: 0, credits: 0 },
    );
const lock = () => {
    trading.applyAccepted(token(), 1, true);
    trading.applyAccepted(token(), 2, true);
    trading.applyConfirmation(token());
};

beforeEach(() => {
    vi.useFakeTimers();
    trading.reset();
    send.mockClear();
    send.mockReturnValue(true);
    wallet.setSilver(0);
});
afterEach(() => {
    detach?.();
    detach = undefined;
    trading.reset();
    vi.useRealTimers();
});

describe('room trading', () => {
    it('keeps inventory closed after cancellation acknowledgement and permits a subsequent incoming trade', () => {
        open();
        trading.cancel();
        windows.hide('inventory');
        trading.applyClosed(token());
        expect(windows.isVisible('inventory')).toBe(false);
        expect(trading.applyOpen(token(), own, other)).toBe(true);
        expect(windows.isVisible('inventory')).toBe(true);
    });
    it.each([100, 200])(
        'rejects %i independent items atomically, including identical non-groupable items',
        count => {
            open();
            for (const distinctTypes of [true, false]) {
                const items = Array.from({ length: count }, (_, i) =>
                    furniture(i + 1, {
                        spriteId: distinctTypes ? i + 1 : 1,
                        isGroupable: distinctTypes,
                    }),
                );
                expect(tradeGroups(items)).toHaveLength(count);
                expect(trading.offer(items)).toBe(false);
                expect(send).not.toHaveBeenCalled();
                expect(trading.ownOffer?.items).toEqual([]);
                expect(trading.pending).toBeUndefined();
            }
        },
    );
    it.each([1, 9])(
        'completes 200 versus 100 items across %i groups without optimistic changes',
        groups => {
            open();
            const ownItems = Array.from({ length: 200 }, (_, i) =>
                furniture(1001 + i, { spriteId: 1 + (i % groups) }),
            );
            const peerItems = Array.from({ length: 100 }, (_, i) =>
                furniture(2001 + i, { spriteId: 1 + (i % groups) }),
            );
            expect(trading.offer(ownItems)).toBe(true);
            expect(send).toHaveBeenLastCalledWith({
                type: 'add',
                itemIds: ownItems.map(item => item.itemId),
            });
            expect(trading.ownOffer?.items).toHaveLength(0);
            trading.applyOffers(
                token(),
                { userId: 1, items: ownItems, itemCount: 200, credits: 0 },
                { userId: 2, items: peerItems, itemCount: 100, credits: 5 },
            );
            expect(tradeGroups(trading.ownOffer!.items)).toHaveLength(groups);
            expect(tradeGroups(trading.otherOffer!.items)).toHaveLength(groups);
            expect(trading.ownOffer?.itemCount).toBe(200);
            expect(trading.otherOffer?.itemCount).toBe(100);
            expect(trading.remove(ownItems[199].itemId)).toBe(true);
            expect(trading.ownOffer?.items).toHaveLength(200);
            trading.rejectCommand(token(), 'Keep the original offer for this test');
            expect(trading.accept()).toBe(true);
            lock();
            vi.advanceTimersByTime(2999);
            expect(trading.confirm()).toBe(false);
            vi.advanceTimersByTime(1);
            expect(trading.confirm()).toBe(true);
            expect(trading.ownOffer?.items).toHaveLength(200);
            expect(trading.otherOffer?.items).toHaveLength(100);
            trading.applyCompleted(token());
            expect(trading.phase).toBe('completed');
            expect(trading.ownOffer).toBeUndefined();
        },
    );
    it('explains unavailability without emitting a stub packet or creating a trade', () => {
        expect(trading.requestOpen(42)).toBe(false);
        expect(trading.phase).toBe('unavailable');
        expect(trading.phase !== 'idle').toBe(true);
        expect(trading.active).toBe(false);
        trading.cancel();
        expect(trading.phase !== 'idle').toBe(false);
    });
    it('waits for an open response and rejects simultaneous trades and stale opens', () => {
        detach = trading.attachTransport(send);
        const previous = token();
        expect(trading.requestOpen(42)).toBe(true);
        expect(send).toHaveBeenLastCalledWith({ type: 'open', roomObjectId: 42 });
        expect(trading.phase).toBe('opening');
        expect(trading.own).toBeUndefined();
        expect(trading.requestOpen(43)).toBe(false);
        expect(trading.applyOpen(previous, own, other)).toBe(false);
        expect(trading.applyOpen(token(), own, other)).toBe(true);
    });
    it('keeps offers and inventory references server-owned; removes using trade IDs', () => {
        open();
        expect(trading.offer([furniture(1)])).toBe(true);
        expect(trading.ownOffer?.items).toEqual([]);
        expect(trading.offer([furniture(1)])).toBe(false);
        offers();
        expect(trading.remove(999)).toBe(false);
        expect(trading.remove(1)).toBe(true);
        expect(send).toHaveBeenLastCalledWith({ type: 'remove', itemId: 1 });
        expect(trading.ownOffer?.items).toHaveLength(1);
    });
    it('requires server locks and a full three-second countdown before confirmation', () => {
        open();
        offers();
        expect(trading.accept()).toBe(true);
        expect(trading.ownAccepted).toBe(false);
        trading.applyAccepted(token(), 99, true);
        expect(trading.otherAccepted).toBe(false);
        lock();
        expect(trading.canEdit).toBe(false);
        expect(trading.confirm()).toBe(false);
        vi.advanceTimersByTime(2999);
        expect(trading.phase).toBe('countdown');
        vi.advanceTimersByTime(1);
        expect(trading.confirm()).toBe(true);
        expect(trading.confirm()).toBe(false);
        expect(trading.phase).toBe('waiting');
        trading.applyCompleted(token());
        expect(trading.phase).toBe('completed');
        expect(trading.ownOffer).toBeUndefined();
    });
    it('invalidates both locks and stops the countdown whenever offers change', () => {
        open();
        offers();
        lock();
        vi.advanceTimersByTime(1000);
        offers([furniture(2)]);
        vi.advanceTimersByTime(5000);
        expect(trading.phase).toBe('offering');
        expect(trading.ownAccepted || trading.otherAccepted).toBe(false);
        expect(trading.confirm()).toBe(false);
    });
    it('allows one-sided gifts but blocks empty trades and unmet silver fees', () => {
        open();
        expect(trading.canAccept).toBe(false);
        offers();
        expect(trading.canAccept).toBe(true);
        trading.applySilver(token(), 10, 2, 3);
        expect(trading.canAccept).toBe(false);
        trading.applySilver(token(), 10, 7, 3);
        expect(trading.canAccept).toBe(true);
    });
    it('warns on a gift without inventing acceptance or blocking the request', () => {
        open();
        offers();
        expect(trading.accept()).toBe(true);
        expect(trading.notice).toContain('giving your items away');
        expect(trading.ownAccepted).toBe(false);
        expect(send).toHaveBeenLastCalledWith({ type: 'accept' });
    });
    it('caps silver requests by wallet balance and the remaining fee', () => {
        open();
        trading.applySilver(token(), 10, 0, 0);
        expect(trading.changeSilver(true)).toBe(false);
        wallet.setSilver(5);
        expect(trading.changeSilver(true)).toBe(true);
        expect(trading.ownSilver).toBe(0);
        trading.applySilver(token(), 10, 5, 0);
        expect(trading.changeSilver(true)).toBe(false);
        expect(trading.changeSilver(false)).toBe(true);
        trading.applySilver(token(), 10, 4, 6);
        expect(trading.changeSilver(true)).toBe(false);
    });
    it('invalidates confirmation when the server changes a silver contribution', () => {
        open();
        offers();
        trading.applySilver(token(), 10, 5, 5);
        lock();
        trading.applySilver(token(), 10, 4, 5);
        vi.advanceTimersByTime(5000);
        expect(trading.phase).toBe('offering');
        expect(trading.ownAccepted || trading.otherAccepted).toBe(false);
        expect(trading.confirm()).toBe(false);
    });
    it('honors committed completion if cancellation races the server commit', () => {
        open();
        offers();
        lock();
        vi.advanceTimersByTime(3000);
        trading.confirm();
        trading.cancel();
        trading.applyCompleted(token());
        expect(trading.phase).toBe('completed');
    });
    it('blocks restricted accounts', () => {
        detach = trading.attachTransport(send);
        trading.applyOpen(token(), { ...own, canTrade: false }, other);
        offers();
        expect(trading.canAccept).toBe(false);
        expect(trading.offer([furniture(2)])).toBe(false);
    });
    it('keeps a rejected request recoverable and waits for cancellation acknowledgement', () => {
        open();
        offers();
        send.mockReturnValueOnce(false);
        expect(trading.accept()).toBe(false);
        expect(trading.pending).toBeUndefined();
        trading.cancel();
        expect(trading.phase).toBe('cancelling');
        trading.rejectCommand(token(), 'Try again');
        expect(trading.phase).toBe('offering');
        trading.cancel();
        trading.applyClosed(token(), 'Peer left');
        expect(trading.phase).toBe('closed');
        expect(trading.notice).toBe('Peer left');
    });
    it('declines during confirmation without inventing success', () => {
        open();
        offers();
        lock();
        trading.cancel();
        expect(send).toHaveBeenLastCalledWith({ type: 'decline' });
        vi.advanceTimersByTime(5000);
        expect(trading.phase).toBe('cancelling');
        trading.applyCompleted(token());
        expect(trading.phase).toBe('cancelling');
    });
    it.each([roomScope, connectionScope])(
        'clears the visit and rejects old callbacks after reset (%s)',
        scope => {
            open();
            offers();
            lock();
            const old = token();
            scope.reset();
            vi.advanceTimersByTime(5000);
            expect(trading.phase).toBe('idle');
            expect(trading.phase !== 'idle').toBe(false);
            expect(trading.applyOpen(old, own, other)).toBe(false);
            trading.applyOpen(token(), own, other);
            trading.applyClosed(old, 'Old close');
            expect(trading.phase).toBe('offering');
        },
    );
});

describe('AS3 trading slots', () => {
    it('uses only guild identity fields 1–4 when grouping', () => {
        const data = (values: string[]) => {
            const result = new StringDataType();
            result.setValue(values);
            return result;
        };
        const a = furniture(1, {
            category: FurnitureSpecialType.GuildFurni,
            stuffData: data(['0', '1', '2', '3', '4', 'extra']),
        });
        const b = furniture(2, {
            category: FurnitureSpecialType.GuildFurni,
            stuffData: data(['1', '1', '2', '3', '4', 'different']),
        });
        const c = furniture(3, {
            category: FurnitureSpecialType.GuildFurni,
            stuffData: data(['0', '9', '2', '3', '4']),
        });
        expect(tradeGroups([a, b, c]).map(group => group.length)).toEqual([2, 1]);
    });
    it('caps individual copies at 1,500 even when they share one group', () => {
        const items = Array.from({ length: 1500 }, (_, i) => furniture(i + 1));
        expect(canOfferFurniture(furniture(1501), items.slice(0, -1))).toBe(true);
        expect(canOfferFurniture(furniture(1501), items)).toBe(false);
    });
    it('limits to nine groups but allows more copies of an existing group', () => {
        const items = Array.from({ length: 9 }, (_, i) =>
            furniture(i + 1, { spriteId: i + 1 }),
        );
        expect(canOfferFurniture(furniture(50, { spriteId: 50 }), items)).toBe(false);
        expect(canOfferFurniture(furniture(51, { spriteId: 1 }), items)).toBe(true);
        expect(canOfferFurniture(items[0], items)).toBe(false);
        expect(canOfferFurniture(furniture(52, { isTradeable: false }), [])).toBe(
            false,
        );
    });
    it('does not stack non-groupable furniture or different poster variants', () => {
        expect(
            tradeGroups([
                furniture(1, { isGroupable: false }),
                furniture(2, { isGroupable: false }),
            ]),
        ).toHaveLength(2);
        const a = new LegacyDataType();
        const b = new LegacyDataType();
        vi.spyOn(a, 'getLegacyString').mockReturnValue('1');
        vi.spyOn(b, 'getLegacyString').mockReturnValue('2');
        expect(
            tradeGroups([
                furniture(1, { category: FurnitureSpecialType.Poster, stuffData: a }),
                furniture(2, { category: FurnitureSpecialType.Poster, stuffData: b }),
            ]),
        ).toHaveLength(2);
    });
});
