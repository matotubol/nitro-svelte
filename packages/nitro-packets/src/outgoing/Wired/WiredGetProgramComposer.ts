import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredGetProgramComposerType = {
    programId: number;
};

export class WiredGetProgramComposer implements IOutgoingPacket<WiredGetProgramComposerType> {
    public constructor(private params: WiredGetProgramComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.programId];
    }
}
