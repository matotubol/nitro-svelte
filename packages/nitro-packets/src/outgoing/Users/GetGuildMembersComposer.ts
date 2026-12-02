import type { IOutgoingPacket, GuildMemberSearchType } from '@nitrodevco/nitro-api';

export type GetGuildMembersComposerType = {
    readonly guildId: number;
    readonly pageIndex: number;
    readonly nameFilter: string;
    readonly searchType: GuildMemberSearchType;
};

export class GetGuildMembersComposer implements IOutgoingPacket<GetGuildMembersComposerType> {
    constructor(private readonly params: GetGuildMembersComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.guildId,
            this.params.pageIndex,
            this.params.nameFilter,
            this.params.searchType,
        ];
    }
}
