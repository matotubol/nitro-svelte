import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type WiredVocabularyMessageType = {
    /** What the client quotes back so the server can answer with an empty document. */
    hash: number;
    /** The whole node-type vocabulary; empty when the quoted hash already matched. */
    json: string;
};

export class WiredVocabularyMessage implements IIncomingPacket<WiredVocabularyMessageType> {
    public parse(wrapper: IMessageDataWrapper): WiredVocabularyMessageType {
        return {
            hash: wrapper.readInt(),
            json: wrapper.readString(),
        };
    }
}
