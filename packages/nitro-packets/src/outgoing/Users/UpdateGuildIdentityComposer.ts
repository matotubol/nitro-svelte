import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UpdateGuildIdentityComposerType = {
    readonly guildId: number;
    readonly name: string;
    readonly description: string;
};

export class UpdateGuildIdentityComposer implements IOutgoingPacket<UpdateGuildIdentityComposerType> {
    constructor(private readonly params: UpdateGuildIdentityComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.name, this.params.description];
    }
}
