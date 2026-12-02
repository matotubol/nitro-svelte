import { describe, expect, it } from 'vitest';
import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import {
    BadgesEventMessage,
    BadgePointLimitsEventMessage,
    BadgeReceivedEventMessage,
    HabboUserBadgesMessage,
    SetActivatedBadgesComposer,
    GetSelectedBadgesComposer,
    GetBadgePointLimitsComposer,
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
    const result = new type().parse(wrapper);
    expect(wrapper.bytesAvailable).toBe(false);
    return result;
};
describe('AS3 badge wire contract', () => {
    it('consumes every field of inventory, grant and selected records', () => {
        const badge = { id: 12, code: 'ADM', ownerCount: 9, rarity: 6 };
        expect(parse(BadgesEventMessage, [2, 1, 1, 12, 'ADM', 9, 6])).toEqual({
            totalFragments: 2,
            fragmentNo: 1,
            badges: [badge],
        });
        expect(parse(BadgeReceivedEventMessage, [12, 'ADM', 9, 6])).toEqual(badge);
        expect(parse(HabboUserBadgesMessage, [7, 1, 5, 'ADM', 9, 6])).toEqual({
            userId: 7,
            badges: [{ slot: 5, code: 'ADM', ownerCount: 9, rarity: 6 }],
        });
        expect(parse(BadgesEventMessage, [1, 0, 0]).badges).toEqual([]);
        expect(parse(HabboUserBadgesMessage, [7, 0]).badges).toEqual([]);
    });

    it('rejects malformed fragment metadata and oversized equipment', () => {
        for (const fields of [
            [0, 0, 0],
            [1, -1, 0],
            [1, 1, 0],
            [1, 0, -1],
        ])
            expect(() => parse(BadgesEventMessage, fields)).toThrow();
        expect(() => parse(HabboUserBadgesMessage, [7, 6])).toThrow();
    });

    it('decodes grouped achievement thresholds and exact custom badge codes', () => {
        expect(outgoingHeaderOf(GetBadgePointLimitsComposer)).toBe(981);
        expect(new GetBadgePointLimitsComposer({}).compose()).toEqual([]);
        expect(incomingHeaderOf(BadgePointLimitsEventMessage)).toBe(1933);
        expect(
            parse(BadgePointLimitsEventMessage, [
                2,
                'RespectEarned',
                2,
                1,
                1,
                10,
                1166,
                'RespectExpert',
                1,
                0,
                1500,
            ]).limits,
        ).toEqual(
            new Map([
                ['ACH_RespectEarned1', 1],
                ['ACH_RespectEarned10', 1166],
                ['ACH_RespectExpert', 1500],
            ]),
        );
        expect(parse(BadgePointLimitsEventMessage, [0]).limits.size).toBe(0);
        for (const fields of [
            [-1],
            [1, 'RespectEarned', -1],
            [1, 'RespectEarned', 1, 10],
            [1, 'RespectEarned', 1, -1, 1166],
            [1, 'RespectEarned', 2, 10, 1166, 10, 1166],
        ])
            expect(() => parse(BadgePointLimitsEventMessage, fields)).toThrow();
    });

    it('preserves headers and writes five pairs without a count prefix', () => {
        expect(outgoingHeaderOf(SetActivatedBadgesComposer)).toBe(2073);
        expect(outgoingHeaderOf(GetSelectedBadgesComposer)).toBe(2316);
        expect(new GetSelectedBadgesComposer({ userId: 7 }).compose()).toEqual([7]);
        expect(new SetActivatedBadgesComposer({ badgeCodes: [] }).compose()).toEqual([
            1,
            '',
            2,
            '',
            3,
            '',
            4,
            '',
            5,
            '',
        ]);
        expect(() =>
            new SetActivatedBadgesComposer({ badgeCodes: ['ADM', 'ADM'] }).compose(),
        ).toThrow();
        expect(() =>
            new SetActivatedBadgesComposer({ badgeCodes: [''] }).compose(),
        ).toThrow();
        expect(() =>
            new SetActivatedBadgesComposer({
                badgeCodes: ['1', '2', '3', '4', '5', '6'],
            }).compose(),
        ).toThrow();
    });
});
