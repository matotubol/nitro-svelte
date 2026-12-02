import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type RemoveAdminRightsFromMemberComposerType = {
    readonly guildId: number;
    readonly playerId: number;
};

export class RemoveAdminRightsFromMemberComposer implements IOutgoingPacket<RemoveAdminRightsFromMemberComposerType> {
    constructor(private readonly params: RemoveAdminRightsFromMemberComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.playerId];
    }
}
