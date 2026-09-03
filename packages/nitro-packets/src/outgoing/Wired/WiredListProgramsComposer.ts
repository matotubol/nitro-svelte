import { IOutgoingPacket } from '@nitrodevco/nitro-api';

/** Also what marks this session as an open editor, so a save landing later reaches it. */
export type WiredListProgramsComposerType = object;

export class WiredListProgramsComposer implements IOutgoingPacket<WiredListProgramsComposerType> {
    public constructor(private params: WiredListProgramsComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
