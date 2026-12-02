import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UpdateGuildColorsComposerType = {
    readonly guildId: number;
    readonly primaryColorId: number;
    readonly secondaryColorId: number;
};

export class UpdateGuildColorsComposer implements IOutgoingPacket<UpdateGuildColorsComposerType> {
    constructor(private readonly params: UpdateGuildColorsComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [
            this.params.guildId,
            this.params.primaryColorId,
            this.params.secondaryColorId,
        ];
    }
}
