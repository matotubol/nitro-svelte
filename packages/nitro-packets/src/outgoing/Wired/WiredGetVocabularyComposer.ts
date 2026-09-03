import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredGetVocabularyComposerType = {
    /** What the client last received; zero means it has none. */
    vocabularyHash: number;
};

export class WiredGetVocabularyComposer implements IOutgoingPacket<WiredGetVocabularyComposerType> {
    public constructor(private params: WiredGetVocabularyComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.vocabularyHash];
    }
}
