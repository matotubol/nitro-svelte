import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UnblockGroupMemberComposerType = {
    readonly guildId: number;
    readonly playerId: number;
};

export class UnblockGroupMemberComposer implements IOutgoingPacket<UnblockGroupMemberComposerType> {
    constructor(private readonly params: UnblockGroupMemberComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.playerId];
    }
}
