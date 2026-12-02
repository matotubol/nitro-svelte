import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetHabboGroupDetailsComposerType = {
    readonly guildId: number;
    readonly openDetails: boolean;
};

export class GetHabboGroupDetailsComposer implements IOutgoingPacket<GetHabboGroupDetailsComposerType> {
    constructor(private readonly params: GetHabboGroupDetailsComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.openDetails];
    }
}
