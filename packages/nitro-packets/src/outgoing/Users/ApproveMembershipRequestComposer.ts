import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ApproveMembershipRequestComposerType = {
    readonly guildId: number;
    readonly playerId: number;
};

export class ApproveMembershipRequestComposer implements IOutgoingPacket<ApproveMembershipRequestComposerType> {
    constructor(private readonly params: ApproveMembershipRequestComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.playerId];
    }
}
