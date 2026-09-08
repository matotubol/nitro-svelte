import { describe, expect, it } from 'vitest';

import { BinaryReader, BinaryWriter } from '@nitrodevco/nitro-api';

/*
 * The byte-level contract the socket's framing sits on. These pin the
 * behaviours socket.svelte.ts assumes of nitro-api's codec: getBuffer() is
 * exact-length, position can rewind to patch a length prefix in place, and
 * readBytes hands out an independent window whose reads and toString stay
 * inside it.
 */

describe('BinaryWriter', () => {
    it('grows past its initial capacity and returns an exact-length buffer', () => {
        const writer = new BinaryWriter(8);

        for (let value = 0; value < 100; value++) writer.writeInt(value);

        const buffer = writer.getBuffer();

        expect(buffer.byteLength).toBe(400);
        expect(new DataView(buffer).getInt32(4 * 99)).toBe(99);
    });

    it('patches in place when position rewinds, without truncating what follows', () => {
        const writer = new BinaryWriter();

        writer.writeInt(0);
        writer.writeShort(4000);
        writer.writeString('abc');

        const end = writer.position;

        writer.position = 0;
        writer.writeInt(end - 4);
        writer.position = end;

        const view = new DataView(writer.getBuffer());

        expect(view.byteLength).toBe(end);
        expect(view.getInt32(0)).toBe(end - 4);
        expect(view.getInt16(4)).toBe(4000);
        expect(view.getInt16(6)).toBe(3);
    });

    it('prefixes strings with their encoded byte length, not their code-unit count', () => {
        const writer = new BinaryWriter();

        // h(1) é(2) l(1) l(1) o(1) 🙂(4) = 10 encoded bytes for 7 code units
        writer.writeString('héllo🙂');

        const view = new DataView(writer.getBuffer());

        expect(view.getInt16(0)).toBe(10);
        expect(view.byteLength).toBe(12);
    });
});

describe('BinaryReader', () => {
    it('readBytes returns an independent window and advances the parent past it', () => {
        const writer = new BinaryWriter();

        writer.writeInt(7).writeString('abc').writeInt(9);

        const reader = new BinaryReader(writer.getBuffer());

        expect(reader.readInt()).toBe(7);

        const window = reader.readBytes(reader.readShort());

        expect(window.toString('utf8')).toBe('abc');
        expect(window.remaining()).toBe(3);
        expect(reader.readInt()).toBe(9);
    });

    it('round-trips multi-byte strings through the readString shape', () => {
        // exactly EvaWireDataWrapper.readString: short length, then that many bytes
        const writer = new BinaryWriter();

        writer.writeString('ünïcödé 🙂');

        const reader = new BinaryReader(writer.getBuffer());

        expect(reader.readBytes(reader.readShort()).toString('utf8')).toBe(
            'ünïcödé 🙂',
        );
    });

    it('throws on a window past the end instead of truncating silently', () => {
        const writer = new BinaryWriter();

        writer.writeInt(1);

        const reader = new BinaryReader(writer.getBuffer());

        expect(() => reader.readBytes(64)).toThrow();
    });

    it('toArrayBuffer copies the window alone, never the buffer behind it', () => {
        const writer = new BinaryWriter();

        writer.writeInt(1).writeInt(2).writeInt(3);

        const reader = new BinaryReader(writer.getBuffer());

        reader.readInt();

        const copy = reader.readBytes(4).toArrayBuffer();

        expect(copy.byteLength).toBe(4);
        expect(new DataView(copy).getInt32(0)).toBe(2);
    });
});
