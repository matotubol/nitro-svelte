import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type AddAdminRightsToMemberComposerType = {
    readonly guildId: number;
    readonly playerId: number;
};

export class AddAdminRightsToMemberComposer implements IOutgoingPacket<AddAdminRightsToMemberComposerType> {
    constructor(private readonly params: AddAdminRightsToMemberComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.playerId];
    }
}
