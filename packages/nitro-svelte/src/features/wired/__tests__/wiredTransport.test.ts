import { describe, expect, it } from 'vitest';

import {
    BinaryReader,
    BinaryWriter,
    EvaWireDataWrapper,
    ParseUtf8,
} from '@nitrodevco/nitro-api';
import {
    WiredProgramMessage,
    WiredSaveProgramComposer,
    WiredVocabularyMessage,
} from '@nitrodevco/nitro-packets';

import { decodePackets, encodePacket } from '#base/runtime/net/wireCodec';

/*
 * D-E35: a wired JSON document travels as UTF-8 behind an int count on both sides, so it
 * is not held to the short a string is prefixed with. Proven on a document past that cap,
 * with a multi-byte character so the count is bytes and not chars.
 */

const BIG_DOCUMENT = `{"name":"héllo","nodes":[${Array.from({ length: 1200 }, () => '{"key":"k","type":"effect.say"}').join(',')}]}`;

const UTF8 = new TextEncoder().encode(BIG_DOCUMENT);

/** A server frame's body as the client reads it: the header, then whatever the writer put behind it. */
const wrapperOf = (
    header: number,
    write: (writer: BinaryWriter) => void,
): EvaWireDataWrapper => {
    const writer = new BinaryWriter();

    write(writer);

    return new EvaWireDataWrapper(header, new BinaryReader(writer.getBuffer()));
};

describe('wired JSON transport', () => {
    it('uses a document past what a string can carry', () => {
        expect(UTF8.byteLength).toBeGreaterThan(32767);
        expect(UTF8.byteLength).not.toBe(BIG_DOCUMENT.length);
    });

    it('reads the vocabulary as hash, count and bytes, and an empty payload as the empty string', () => {
        const parsed = new WiredVocabularyMessage().parse(
            wrapperOf(4200, writer => {
                writer.writeInt(77);
                writer.writeInt(UTF8.byteLength);
                writer.writeBytes(UTF8.buffer as ArrayBuffer);
            }),
        );

        expect(parsed.hash).toBe(77);
        expect(parsed.json).toBe(BIG_DOCUMENT);

        const empty = new WiredVocabularyMessage().parse(
            wrapperOf(4200, writer => {
                writer.writeInt(77);
                writer.writeInt(0);
            }),
        );

        expect(empty.json).toBe('');
    });

    it('reads a program document between its version and its refusals', () => {
        const parsed = new WiredProgramMessage().parse(
            wrapperOf(4202, writer => {
                writer.writeInt(5);
                writer.writeInt(3);
                writer.writeInt(UTF8.byteLength);
                writer.writeBytes(UTF8.buffer as ArrayBuffer);
                writer.writeInt(1);
                writer.writeString('k');
                writer.writeInt(1);
                writer.writeString('why');
            }),
        );

        expect(parsed).toEqual({
            programId: 5,
            version: 3,
            documentJson: BIG_DOCUMENT,
            refusalNodeKeys: ['k'],
            refusalMessages: ['why'],
        });
    });

    it('composes a save as id, version, count and bytes that read back whole', () => {
        const wire = encodePacket(
            4203,
            new WiredSaveProgramComposer({
                programId: 9,
                expectedVersion: 2,
                documentJson: BIG_DOCUMENT,
            }).compose(),
        );
        const { wrappers, malformed } = decodePackets(wire);

        expect(malformed).toBe(false);
        expect(wrappers).toHaveLength(1);

        const [packet] = wrappers;

        expect(packet.readInt()).toBe(9);
        expect(packet.readInt()).toBe(2);
        expect(ParseUtf8(packet)).toBe(BIG_DOCUMENT);
        expect(packet.bytesAvailable).toBe(false);
    });

    it('composes an empty document as a zero count', () => {
        const wire = encodePacket(
            4203,
            new WiredSaveProgramComposer({
                programId: 0,
                expectedVersion: 0,
                documentJson: '',
            }).compose(),
        );
        const [packet] = decodePackets(wire).wrappers;

        expect(packet.readInt()).toBe(0);
        expect(packet.readInt()).toBe(0);
        expect(packet.readInt()).toBe(0);
        expect(packet.bytesAvailable).toBe(false);
    });
});
