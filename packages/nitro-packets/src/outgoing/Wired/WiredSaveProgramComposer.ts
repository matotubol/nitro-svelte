import { ComposeUtf8, IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredSaveProgramComposerType = {
    /** Zero for a program this room does not have yet. */
    programId: number;
    /** The version the author read before editing; zero for a create. */
    expectedVersion: number;
    /** The whole document; it goes out as UTF-8 behind an int count, past what a string can carry. */
    documentJson: string;
};

export class WiredSaveProgramComposer implements IOutgoingPacket<WiredSaveProgramComposerType> {
    public constructor(private params: WiredSaveProgramComposerType) {}

    public compose(): (number | string | boolean | ArrayBuffer)[] {
        return [
            this.params.programId,
            this.params.expectedVersion,
            ...ComposeUtf8(this.params.documentJson),
        ];
    }
}
