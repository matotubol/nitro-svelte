import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredDeleteProgramComposerType = {
    programId: number;
};

export class WiredDeleteProgramComposer implements IOutgoingPacket<WiredDeleteProgramComposerType> {
    public constructor(private params: WiredDeleteProgramComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.programId];
    }
}
