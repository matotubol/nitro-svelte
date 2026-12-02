import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type JoinHabboGroupComposerType = {
    readonly guildId: number;
};

export class JoinHabboGroupComposer implements IOutgoingPacket<JoinHabboGroupComposerType> {
    constructor(private readonly params: JoinHabboGroupComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId];
    }
}
