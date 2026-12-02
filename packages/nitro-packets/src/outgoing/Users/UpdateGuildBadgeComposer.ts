import type { IOutgoingPacket, GuildBadgePart } from '@nitrodevco/nitro-api';
import { writeGuildBadgeParts } from '../../codec/guilds/guildRecords';

export type UpdateGuildBadgeComposerType = {
    readonly guildId: number;
    readonly badgeParts: readonly GuildBadgePart[];
};

export class UpdateGuildBadgeComposer implements IOutgoingPacket<UpdateGuildBadgeComposerType> {
    constructor(private readonly params: UpdateGuildBadgeComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, ...writeGuildBadgeParts(this.params.badgeParts)];
    }
}
