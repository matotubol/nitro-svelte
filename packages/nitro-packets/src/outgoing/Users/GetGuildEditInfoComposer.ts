import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetGuildEditInfoComposerType = {
    readonly guildId: number;
};

export class GetGuildEditInfoComposer implements IOutgoingPacket<GetGuildEditInfoComposerType> {
    constructor(private readonly params: GetGuildEditInfoComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId];
    }
}
