import type { IMessageDataWrapper } from '@nitrodevco/nitro-api';
import {
    BinaryReader,
    BinaryWriter,
    Byte,
    EvaWireDataWrapper,
    NitroLogger,
    Short,
} from '@nitrodevco/nitro-api';

/** Inclusive server-to-client EvaWire frame length, shared with Turbo.Networking.
 * Counts the two-byte header and payload after the four-byte length prefix.
 * A WebSocket message may carry multiple frames or only part of one.
 */
export const MAX_PACKET_BYTES = 1_048_576;

/** One composed field; an unset optional field arrives as null or undefined and goes out as an empty string. */
export type WireValue =
    number | string | boolean | Byte | Short | ArrayBuffer | null | undefined;

export type DecodedPackets = {
    wrappers: IMessageDataWrapper[];
    /** Bytes the wrappers took off the front; what remains is a packet still arriving. */
    consumed: number;
    /** A length that cannot be one: the stream is desynced and the caller drops the whole buffer. */
    malformed: boolean;
};

/** The receive buffer after one WebSocket message: adopted whole when nothing was pending, else concatenated. */
export const appendBytes = (
    buffered: ArrayBuffer,
    incoming: ArrayBuffer,
): ArrayBuffer => {
    // steady state: the last message drained fully, so adopt this one without
    // copying — the concat exists only for packets that straddle messages
    if (buffered.byteLength === 0) return incoming;

    const array = new Uint8Array(buffered.byteLength + incoming.byteLength);

    array.set(new Uint8Array(buffered), 0);
    array.set(new Uint8Array(incoming), buffered.byteLength);

    return array.buffer;
};

/** Splits every whole `int32 length | int16 header | body` frame off the front of the buffer. */
export const decodePackets = (buffer: ArrayBuffer): DecodedPackets => {
    const wrappers: IMessageDataWrapper[] = [];
    const reader = new BinaryReader(buffer);

    let consumed = 0;

    try {
        while (buffer.byteLength - consumed >= 4) {
            const length = reader.readInt();

            // too small to hold a header, negative (readInt is signed), or past
            // the ceiling: not a length, and EvaWire has no resync marker to skip to
            if (length < 2 || length > MAX_PACKET_BYTES) {
                NitroLogger.error(`Socket: Malformed packet length: ${length}`);

                return { wrappers, consumed, malformed: true };
            }

            // the body has not all arrived yet: leave it buffered for the next frame
            if (length > reader.remaining()) break;

            const extracted = reader.readBytes(length);

            wrappers.push(new EvaWireDataWrapper(extracted.readShort(), extracted));

            consumed += length + 4;
        }
    } catch (err) {
        NitroLogger.error(err);
    }

    return { wrappers, consumed, malformed: false };
};

/** One EvaWire frame: the int32 length prefix counts the header and body behind it. */
export const encodePacket = (header: number, values: WireValue[]): ArrayBuffer => {
    const writer = new BinaryWriter();

    // length prefix, patched once the body size is known — one buffer, not
    // a second writer copying the whole packet just to put four bytes first
    writer.writeInt(0);
    writer.writeShort(header);

    for (const value of values) {
        let type: string = typeof value;

        if (type === 'object') {
            if (value === null) type = 'null';
            else if (value instanceof Byte) type = 'byte';
            else if (value instanceof Short) type = 'short';
            else if (value instanceof ArrayBuffer) type = 'arraybuffer';
        }

        switch (type) {
            case 'undefined':
            case 'null':
                writer.writeShort(0);
                break;
            case 'byte':
                writer.writeByte((value as Byte).value);
                break;
            case 'short':
                writer.writeShort((value as Short).value);
                break;
            case 'number':
                writer.writeInt(value as number);
                break;
            case 'boolean':
                writer.writeByte(value ? 1 : 0);
                break;
            case 'string':
                if (!value) writer.writeShort(0);
                else writer.writeString(value as string, true);
                break;
            case 'arraybuffer':
                writer.writeBytes(value as ArrayBuffer);
                break;
        }
    }

    const end = writer.position;

    writer.position = 0;
    writer.writeInt(end - 4);
    writer.position = end;

    return writer.getBuffer();
};
