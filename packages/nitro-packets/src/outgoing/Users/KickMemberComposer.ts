import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type KickMemberComposerType = {
    readonly guildId: number;
    readonly playerId: number;
    readonly block: boolean;
    readonly requestId?: string;
};

export class KickMemberComposer implements IOutgoingPacket<KickMemberComposerType> {
    constructor(private readonly params: KickMemberComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.guildId,
            this.params.playerId,
            this.params.block,
            ...(this.params.requestId ? [this.params.requestId] : []),
        ];
    }
}
