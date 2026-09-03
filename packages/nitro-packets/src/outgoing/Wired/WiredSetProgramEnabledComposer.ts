import { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type WiredSetProgramEnabledComposerType = {
    programId: number;
    enabled: boolean;
};

export class WiredSetProgramEnabledComposer implements IOutgoingPacket<WiredSetProgramEnabledComposerType> {
    public constructor(private params: WiredSetProgramEnabledComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.programId, this.params.enabled];
    }
}
