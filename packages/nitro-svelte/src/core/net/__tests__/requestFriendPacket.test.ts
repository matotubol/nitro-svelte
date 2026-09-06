import { describe, expect, it } from 'vitest';
import { OutgoingHeader, RequestFriendComposer } from '@nitrodevco/nitro-packets';
import { outgoingHeaderOf } from '../packetRegistry';
import { encodePacket } from '../wireCodec';

describe('ID-based friend request wire contract', () => {
    it('encodes exactly one int32 account ID under the registered friend-request header', () => {
        const composer = new RequestFriendComposer({ playerId: 123456 });
        const header = outgoingHeaderOf(RequestFriendComposer);
        expect(header).toBe(OutgoingHeader.RequestFriendComposer);
        const frame = encodePacket(header!, composer.compose());
        const view = new DataView(frame);
        expect(frame.byteLength).toBe(10);
        expect(view.getInt32(0)).toBe(6);
        expect(view.getInt16(4)).toBe(header);
        expect(view.getInt32(6)).toBe(123456);
    });

    it.each([0, -1, 1.5, NaN, Infinity, 0x80000000])(
        'rejects invalid account ID %s',
        playerId => {
            expect(() => new RequestFriendComposer({ playerId })).toThrow(RangeError);
        },
    );

    it('accepts the int32 boundary and snapshots the target against later mutation', () => {
        const params = { playerId: 0x7fffffff };
        const composer = new RequestFriendComposer(params);
        params.playerId = 42;
        expect(composer.compose()).toEqual([0x7fffffff]);
        composer.compose()[0] = 99;
        expect(composer.compose()).toEqual([0x7fffffff]);
    });
});
