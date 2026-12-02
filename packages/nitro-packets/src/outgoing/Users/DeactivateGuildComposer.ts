import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type DeactivateGuildComposerType = {
    readonly guildId: number;
    readonly requestId?: string;
};

export class DeactivateGuildComposer implements IOutgoingPacket<DeactivateGuildComposerType> {
    constructor(private readonly params: DeactivateGuildComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.guildId,
            ...(this.params.requestId ? [this.params.requestId] : []),
        ];
    }
}
