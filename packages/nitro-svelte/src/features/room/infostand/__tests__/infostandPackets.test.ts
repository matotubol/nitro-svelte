import { describe, expect, it } from 'vitest';
import { BinaryReader, BinaryWriter, EvaWireDataWrapper } from '@nitrodevco/nitro-api';
import {
    GetRelationshipStatusInfoComposer,
    RelationshipStatusInfoEventMessage,
    IncomingHeader,
} from '@nitrodevco/nitro-packets';
describe('relationship protocol', () => {
    it('requests the selected player by web ID', () => {
        expect(new GetRelationshipStatusInfoComposer({ userId: 51 }).compose()).toEqual(
            [51],
        );
    });
    it('decodes the server serializer field order and multiple relationships', () => {
        const writer = new BinaryWriter();
        writer.writeInt(51);
        writer.writeInt(2);
        for (const type of [1, 3]) {
            writer.writeInt(type);
            writer.writeInt(4);
            writer.writeInt(99);
            writer.writeString('Alice', true);
            writer.writeString('hd-180-1', true);
        }
        const data = new RelationshipStatusInfoEventMessage().parse(
            new EvaWireDataWrapper(
                IncomingHeader.RelationshipStatusInfoMessage,
                new BinaryReader(writer.getBuffer()),
            ),
        );
        expect(data).toEqual({
            userId: 51,
            entries: [1, 3].map(type => ({
                type,
                count: 4,
                userId: 99,
                name: 'Alice',
                figure: 'hd-180-1',
            })),
        });
    });
});
