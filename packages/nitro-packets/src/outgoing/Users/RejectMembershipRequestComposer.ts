import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type RejectMembershipRequestComposerType = {
    readonly guildId: number;
    readonly playerId: number;
};

export class RejectMembershipRequestComposer implements IOutgoingPacket<RejectMembershipRequestComposerType> {
    constructor(private readonly params: RejectMembershipRequestComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.playerId];
    }
}
