import { describe, expect, it } from 'vitest';
import {
    FurnitureTypeEnum,
    TradeAction,
    TradeActionResult,
    TradeStage,
    TradingLimits,
} from '@nitrodevco/nitro-api';
import {
    OpenTradingComposer,
    TradeActionComposer,
    TradeStateMessage,
    TradingOpenFailedEventMessage,
} from '@nitrodevco/nitro-packets';
import { incomingHeaderOf, outgoingHeaderOf } from '#base/runtime/net/packetRegistry';
import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';
import type { WireValue } from '#base/runtime/net/wireCodec';

const id = 'd01f1f30-ec96-482a-8588-62d23a0746a1';
const req = 'd01f1f30-ec96-482a-8588-62d23a0746a2';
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
const header: WireValue[] = [
    id,
    99,
    5,
    9,
    TradeStage.Offering,
    req,
    TradeActionResult.Applied,
];
const first: WireValue[] = [10, 'Alice', true, false, 1, ...floor];
const second: WireValue[] = [20, 'Bob', false, false, 1, ...wall];
const read = (fields: WireValue[]) => {
    const wrapper = decodePackets(encodePacket(4301, fields)).wrappers[0];
    return new TradeStateMessage().parse(wrapper);
};
const action = {
    tradeId: id,
    peerId: 20,
    reviewRevision: 5,
    requestId: req,
    action: TradeAction.Add,
    itemIds: [11, -22],
};

describe('furniture trade wire', () => {
    it('binds all mutations to one trade and review and preserves signed item IDs', () => {
        expect(outgoingHeaderOf(OpenTradingComposer)).toBe(4302);
        expect(outgoingHeaderOf(TradeActionComposer)).toBe(4301);
        expect(incomingHeaderOf(TradeStateMessage)).toBe(4301);
        expect(new TradeActionComposer(action).compose()).toEqual([
            id,
            20,
            5,
            req,
            0,
            2,
            11,
            -22,
        ]);
        expect(
            new TradeActionComposer({
                ...action,
                action: TradeAction.Confirm,
                itemIds: [],
            }).compose(),
        ).toEqual([id, 20, 5, req, 4, 0]);
        expect(
            new OpenTradingComposer({
                roomId: 99,
                roomObjectId: 0,
                peerId: 20,
                requestId: req,
            }).compose(),
        ).toEqual([99, 0, 20, req]);
        const body = decodePackets(encodePacket(2675, [req, 7, 'Peer'])).wrappers[0];
        expect(new TradingOpenFailedEventMessage().parse(body)).toEqual({
            requestId: req,
            reason: 7,
            otherUserName: 'Peer',
        });
    });
    it('reads both complete sides, locks, identities and the floor/wall variant records', () => {
        const result = read([...header, ...first, ...second]);
        expect(result).toMatchObject({
            tradeId: id,
            roomId: 99,
            revision: 5,
            stateVersion: 9,
            stage: 1,
            requestId: req,
            first: {
                playerId: 10,
                accepted: true,
                confirmed: false,
                items: [
                    {
                        itemId: 11,
                        type: FurnitureTypeEnum.Floor,
                        extra: 42,
                        creationYear: 2026,
                    },
                ],
            },
            second: {
                playerId: 20,
                accepted: false,
                items: [{ itemId: -22, type: FurnitureTypeEnum.Wall, extra: -1 }],
            },
        });
        expect(result.second.items[0].stuffData.getLegacyString()).toBe(
            'poster-variant',
        );
    });
    it('preserves entire large offers', () => {
        const copies = (n: number, idBase: number): WireValue[] =>
            Array.from({ length: n }, (_, i) => [idBase + i, ...floor.slice(1)]).flat();
        const result = read([
            ...header,
            10,
            'Alice',
            false,
            false,
            200,
            ...copies(200, 1000),
            20,
            'Bob',
            false,
            false,
            100,
            ...copies(100, 2000),
        ]);
        expect(result.first.items).toHaveLength(200);
        expect(result.second.items).toHaveLength(100);
    });
    it('rejects malformed envelopes, counts, duplicate items, truncated and trailing data', () => {
        for (const fields of [
            [...header, 10, 'Alice', false, false, TradingLimits.MaxItems + 1],
            [...header, ...first, 10, 'Bob', false, false, 0],
            [...header, ...first, 20, 'Bob', false, false, 1, ...floor],
            [...header, ...first, ...second.slice(0, -1)],
            [...header, ...first, ...second, 0],
            ['bad-id', ...header.slice(1), ...first, ...second],
        ])
            expect(() => read(fields)).toThrow();
        for (const change of [
            { peerId: 0 },
            { tradeId: '' },
            { requestId: '' },
            { reviewRevision: -1 },
            { itemIds: [0] },
            { itemIds: [1, 1] },
            { itemIds: [-0x80000000] },
            { action: TradeAction.Confirm },
        ])
            expect(() =>
                new TradeActionComposer({ ...action, ...change }).compose(),
            ).toThrow();
    });
});
