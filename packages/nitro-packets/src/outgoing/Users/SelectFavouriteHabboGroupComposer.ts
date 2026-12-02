import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type SelectFavouriteHabboGroupComposerType = {
    readonly guildId: number;
};

export class SelectFavouriteHabboGroupComposer implements IOutgoingPacket<SelectFavouriteHabboGroupComposerType> {
    constructor(private readonly params: SelectFavouriteHabboGroupComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId];
    }
}
