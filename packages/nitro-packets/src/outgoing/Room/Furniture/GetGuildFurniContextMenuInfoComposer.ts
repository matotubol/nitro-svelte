import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetGuildFurniContextMenuInfoComposerType = {
    objectId: number;
    guildId: number;
};

export class GetGuildFurniContextMenuInfoComposer implements IOutgoingPacket<GetGuildFurniContextMenuInfoComposerType> {
    constructor(private readonly params: GetGuildFurniContextMenuInfoComposerType) {}

    public compose(): number[] {
        return [this.params.objectId, this.params.guildId];
    }
}
