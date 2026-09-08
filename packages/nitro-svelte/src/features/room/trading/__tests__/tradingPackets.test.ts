import { describe, expect, it } from 'vitest';
import {
    FurnitureTypeEnum,
    TradingLimits,
    TradingOpenFailureReason,
} from '@nitrodevco/nitro-api';
import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import {
    AddItemToTradeComposer,
    AcceptTradingComposer,
    UnacceptTradingComposer,
    ConfirmAcceptTradingComposer,
    ConfirmDeclineTradingComposer,
    CloseTradingComposer,
    AddItemsToTradeComposer,
    RemoveItemFromTradeComposer,
    SilverFeeComposer,
    TradingOpenEventMessage,
    TradingAcceptEventMessage,
    TradingItemListEventMessage,
    TradingOpenFailedEventMessage,
    TradingCloseEventMessage,
    TradeSilverFeeMessage,
    TradeSilverSetMessage,
} from '@nitrodevco/nitro-packets';
import { incomingHeaderOf, outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import type { WireValue } from '#base/runtime/net/wireCodec';

const parse = <T extends object>(
    type: IncomingPacketConstructor<T>,
    fields: WireValue[],
): T => {
    const header = incomingHeaderOf(type);
    expect(header).toBeDefined();
    const wrapper = decodePackets(encodePacket(header!, fields)).wrappers[0];
    const data = new type().parse(wrapper);
    expect(wrapper.bytesAvailable).toBe(false);
    return data;
};
// AS3 X12: ID, type, room reference, sprite, category, groupable, stuff-data,
// creation day/month/year, and the extra int ONLY for floor furniture.
const floor: WireValue[] = [11, 'S', 111, 100, 1, true, 0, '0', 7, 9, 2026, 42];
const wall: WireValue[] = [
    -22,
    'I',
    222,
    200,
    6,
    false,
    0,
    'poster-variant',
    6,
    9,
    2026,
];

describe('AS3 trading wire contract', () => {
    it('reads permission/acceptance flags as integers, not byte booleans', () => {
        expect(parse(TradingOpenEventMessage, [10, 1, 20, 0])).toEqual({
            userId: 10,
            userCanTrade: true,
            otherUserId: 20,
            otherUserCanTrade: false,
        });
        expect(parse(TradingAcceptEventMessage, [10, 1])).toEqual({
            userId: 10,
            userAccepts: true,
        });
    });
    it('reads both furniture records and totals without consuming the next offer', () => {
        const result = parse(TradingItemListEventMessage, [
            10,
            1,
            ...floor,
            1,
            5,
            20,
            1,
            ...wall,
            1,
            0,
        ]);
        expect(result.first.items[0]).toMatchObject({
            itemId: 11,
            roomItemId: 111,
            type: FurnitureTypeEnum.Floor,
            extra: 42,
            creationYear: 2026,
        });
        expect(result.first.credits).toBe(5);
        expect(result.second.items[0]).toMatchObject({
            itemId: -22,
            roomItemId: 222,
            type: FurnitureTypeEnum.Wall,
            extra: -1,
        });
        expect(result.second.items[0].stuffData.getLegacyString()).toBe(
            'poster-variant',
        );
    });
    it('decodes all 200 floor items and 100 wall items without truncation', () => {
        const ownRecords = Array.from({ length: 200 }, (_, i) => [
            1001 + i,
            ...floor.slice(1),
        ]).flat();
        const peerRecords = Array.from({ length: 100 }, (_, i) => [
            -2001 - i,
            ...wall.slice(1),
        ]).flat();
        const result = parse(TradingItemListEventMessage, [
            10,
            200,
            ...ownRecords,
            200,
            0,
            20,
            100,
            ...peerRecords,
            100,
            5,
        ]);
        expect(result.first.items.map(item => item.itemId)).toEqual(
            Array.from({ length: 200 }, (_, i) => 1001 + i),
        );
        expect(result.second.items.map(item => item.itemId)).toEqual(
            Array.from({ length: 100 }, (_, i) => -2001 - i),
        );
        expect(result.first.itemCount).toBe(200);
        expect(result.second.itemCount).toBe(100);
        const ids = result.first.items.map(item => item.itemId);
        expect(new AddItemsToTradeComposer({ itemIds: ids }).compose()).toEqual([
            200,
            ...ids,
        ]);
    });
    it('reads failure reason, close reason and fee payloads', () => {
        expect(parse(TradingOpenFailedEventMessage, [7, 'Peer'])).toEqual({
            reason: TradingOpenFailureReason.AlreadyTrading,
            otherUserName: 'Peer',
        });
        expect(parse(TradingCloseEventMessage, [10, 1])).toEqual({
            userId: 10,
            reason: 1,
        });
        expect(parse(TradeSilverFeeMessage, [10])).toEqual({ silverFee: 10 });
        expect(parse(TradeSilverSetMessage, [3, 7])).toEqual({
            playerSilver: 3,
            otherPlayerSilver: 7,
        });
    });
    it('rejects oversized counts, duplicates, invalid types and truncated item records', () => {
        expect(() =>
            parse(TradingItemListEventMessage, [10, TradingLimits.MaxItems + 1]),
        ).toThrow();
        expect(() =>
            parse(TradingItemListEventMessage, [
                10,
                2,
                ...floor,
                ...floor,
                2,
                0,
                20,
                0,
                0,
                0,
            ]),
        ).toThrow();
        expect(() =>
            parse(TradingItemListEventMessage, [10, 1, 11, 'invalid']),
        ).toThrow();
        expect(() =>
            parse(TradingItemListEventMessage, [10, 1, ...floor.slice(0, -1)]),
        ).toThrow();
    });
    it('preserves signed inventory IDs and snapshots bulk command inputs', () => {
        expect(new AddItemToTradeComposer({ itemId: -22 }).compose()).toEqual([-22]);
        expect(new RemoveItemFromTradeComposer({ itemId: -22 }).compose()).toEqual([
            -22,
        ]);
        const ids = [11, -22];
        const composer = new AddItemsToTradeComposer({ itemIds: ids });
        ids.push(33);
        expect(composer.compose()).toEqual([2, 11, -22]);
        composer.compose()[1] = 99;
        expect(composer.compose()).toEqual([2, 11, -22]);
        expect(new SilverFeeComposer({ increase: true }).compose()).toEqual([true]);
    });
    it('rejects malformed outgoing IDs and keeps every command registered', () => {
        for (const itemId of [0, NaN, 1.5, 0x80000000])
            expect(() => new AddItemToTradeComposer({ itemId })).toThrow();
        expect(() => new AddItemsToTradeComposer({ itemIds: [1, 1] })).toThrow();
        expect(() => new AddItemsToTradeComposer({ itemIds: [] })).toThrow();
        for (const type of [
            AcceptTradingComposer,
            UnacceptTradingComposer,
            ConfirmAcceptTradingComposer,
            ConfirmDeclineTradingComposer,
            CloseTradingComposer,
        ])
            expect(new type().compose()).toEqual([]);
        expect(outgoingHeaderOf(AddItemToTradeComposer)).toBe(1608);
        expect(outgoingHeaderOf(AddItemsToTradeComposer)).toBe(3211);
        expect(outgoingHeaderOf(RemoveItemFromTradeComposer)).toBe(395);
    });
});
