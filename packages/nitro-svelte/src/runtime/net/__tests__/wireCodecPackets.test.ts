import { describe, expect, it } from 'vitest';

import { Byte, Short } from '@nitrodevco/nitro-api';

import {
    appendBytes,
    decodePackets,
    encodePacket,
    MAX_PACKET_BYTES,
} from '../wireCodec';

/*
 * The framing layer alone: an encoded packet decodes back to its header and
 * fields, a packet straddling two WebSocket messages waits for its tail, and a
 * length that cannot be one is a desync, never a short packet.
 */

/** One frame on the wire: int32 body length, int16 header, int32 requestId. */
const frame = (
    header: number,
    bodyBytes: number,
    requestId = 0,
): Uint8Array<ArrayBuffer> => {
    const length = 2 + bodyBytes;
    const wire = new Uint8Array(4 + length);
    const view = new DataView(wire.buffer);

    view.setInt32(0, length);
    view.setInt16(4, header);
    view.setInt32(6, requestId);

    return wire;
};

/** Four bytes claiming a body of `length`, and nothing behind them. */
const lengthPrefixOf = (length: number): Uint8Array<ArrayBuffer> => {
    const wire = new Uint8Array(4);

    new DataView(wire.buffer).setInt32(0, length);

    return wire;
};

const concat = (...parts: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> => {
    const total = parts.reduce((sum, part) => sum + part.byteLength, 0);
    const out = new Uint8Array(total);

    let offset = 0;

    for (const part of parts) {
        out.set(part, offset);
        offset += part.byteLength;
    }

    return out;
};

describe('encodePacket', () => {
    it('round-trips every field type through decodePackets', () => {
        const raw = new Uint8Array([0xab, 0xcd]).buffer;
        const wire = encodePacket(4000, [
            'abc',
            7,
            true,
            false,
            new Byte(5),
            new Short(-2),
            '',
            null,
            undefined,
            raw,
        ]);
        const view = new DataView(wire);

        expect(view.getInt32(0)).toBe(wire.byteLength - 4);
        expect(view.getInt16(4)).toBe(4000);

        const { wrappers, consumed, malformed } = decodePackets(wire);

        expect(malformed).toBe(false);
        expect(consumed).toBe(wire.byteLength);
        expect(wrappers).toHaveLength(1);

        const [packet] = wrappers;

        expect(packet.header).toBe(4000);
        expect(packet.readString()).toBe('abc');
        expect(packet.readInt()).toBe(7);
        expect(packet.readBoolean()).toBe(true);
        expect(packet.readBoolean()).toBe(false);
        expect(packet.readByte()).toBe(5);
        expect(packet.readShort()).toBe(-2);
        // an empty string, null and undefined all go out as a zero-length string
        expect(packet.readString()).toBe('');
        expect(packet.readString()).toBe('');
        expect(packet.readString()).toBe('');
        // a raw buffer goes out as-is, with no length in front of it
        expect(packet.readShort()).toBe(new DataView(raw).getInt16(0));
        expect(packet.bytesAvailable).toBe(false);
    });
});

describe('decodePackets', () => {
    it('splits several packets off one message and keeps a straddling tail', () => {
        const first = frame(1, 4, 11);
        const second = frame(2, 4, 22);
        const third = frame(3, 4, 33);

        let buffered = appendBytes(
            new ArrayBuffer(0),
            concat(first, second, third.slice(0, 5)).buffer,
        );
        let decoded = decodePackets(buffered);

        expect(decoded.malformed).toBe(false);
        expect(decoded.wrappers.map(wrapper => wrapper.header)).toEqual([1, 2]);
        expect(decoded.consumed).toBe(first.byteLength + second.byteLength);

        buffered = appendBytes(buffered.slice(decoded.consumed), third.slice(5).buffer);
        decoded = decodePackets(buffered);

        expect(decoded.wrappers.map(wrapper => wrapper.header)).toEqual([3]);
        expect(decoded.wrappers[0].readInt()).toBe(33);
        expect(decoded.consumed).toBe(buffered.byteLength);
    });

    it('adopts a message without copying when nothing was buffered', () => {
        const data = frame(1, 4).buffer;

        expect(appendBytes(new ArrayBuffer(0), data)).toBe(data);
    });

    it('waits on a length prefix that has not fully arrived', () => {
        const decoded = decodePackets(frame(1, 4, 5).slice(0, 3).buffer);

        expect(decoded).toEqual({ wrappers: [], consumed: 0, malformed: false });
    });

    it.each([0, 1, -1, MAX_PACKET_BYTES + 1])(
        'reports a length of %i as malformed, after the packets framed before it',
        length => {
            const decoded = decodePackets(
                concat(frame(1, 4, 5), lengthPrefixOf(length)).buffer,
            );

            expect(decoded.malformed).toBe(true);
            expect(decoded.wrappers.map(wrapper => wrapper.header)).toEqual([1]);
        },
    );

    it('accepts a body of exactly the ceiling', () => {
        const decoded = decodePackets(frame(1, MAX_PACKET_BYTES - 2, 9).buffer);

        expect(decoded.malformed).toBe(false);
        expect(decoded.wrappers).toHaveLength(1);
        expect(decoded.wrappers[0].readInt()).toBe(9);
    });
});
