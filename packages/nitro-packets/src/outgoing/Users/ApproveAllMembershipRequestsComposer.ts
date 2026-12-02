import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ApproveAllMembershipRequestsComposerType = {
    readonly guildId: number;
};

export class ApproveAllMembershipRequestsComposer implements IOutgoingPacket<ApproveAllMembershipRequestsComposerType> {
    constructor(private readonly params: ApproveAllMembershipRequestsComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId];
    }
}
