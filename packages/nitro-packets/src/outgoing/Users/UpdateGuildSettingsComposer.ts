import type {
    IOutgoingPacket,
    GuildType,
    GuildRightsLevel,
} from '@nitrodevco/nitro-api';

export type UpdateGuildSettingsComposerType = {
    readonly guildId: number;
    readonly guildType: GuildType;
    readonly rightsLevel: GuildRightsLevel;
};

export class UpdateGuildSettingsComposer implements IOutgoingPacket<UpdateGuildSettingsComposerType> {
    constructor(private readonly params: UpdateGuildSettingsComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId, this.params.guildType, this.params.rightsLevel];
    }
}
