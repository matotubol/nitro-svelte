import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { ParseUtf8 } from '@nitrodevco/nitro-api';

export type WiredVocabularyMessageType = {
    /** What the client quotes back so the server can answer with an empty document. */
    hash: number;
    /** The whole node-type vocabulary, sent as UTF-8 behind an int count since it outgrew a string; empty when the quoted hash already matched. */
    json: string;
};

export class WiredVocabularyMessage implements IIncomingPacket<WiredVocabularyMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredVocabularyMessageType {
        return {
            hash: wrapper.readInt(),
            json: ParseUtf8(wrapper),
        };
    }
}
