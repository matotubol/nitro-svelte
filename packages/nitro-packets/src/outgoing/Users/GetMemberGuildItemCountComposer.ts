import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetMemberGuildItemCountComposerType = {
    readonly guildId: number;
    readonly playerId: number;
};

export class GetMemberGuildItemCountComposer implements IOutgoingPacket<GetMemberGuildItemCountComposerType> {
    constructor(private readonly params: GetMemberGuildItemCountComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.playerId];
    }
}
