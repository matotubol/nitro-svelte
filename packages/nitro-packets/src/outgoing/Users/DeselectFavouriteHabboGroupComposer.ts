import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type DeselectFavouriteHabboGroupComposerType = {
    readonly guildId: number;
};

export class DeselectFavouriteHabboGroupComposer implements IOutgoingPacket<DeselectFavouriteHabboGroupComposerType> {
    constructor(private readonly params: DeselectFavouriteHabboGroupComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [this.params.guildId];
    }
}
