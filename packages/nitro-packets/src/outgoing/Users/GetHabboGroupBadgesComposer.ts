import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetHabboGroupBadgesComposerType = object;

export class GetHabboGroupBadgesComposer implements IOutgoingPacket<GetHabboGroupBadgesComposerType> {
    constructor(_params?: GetHabboGroupBadgesComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
