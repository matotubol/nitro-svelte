import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredSaveProgramComposerType = {
    /** Zero for a program this room does not have yet. */
    programId: number;
    /** The version the author read before editing; zero for a create. */
    expectedVersion: number;
    documentJson: string;
};

export class WiredSaveProgramComposer implements IOutgoingPacket<WiredSaveProgramComposerType> {
    public constructor(private params: WiredSaveProgramComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.programId,
            this.params.expectedVersion,
            this.params.documentJson,
        ];
    }
}
