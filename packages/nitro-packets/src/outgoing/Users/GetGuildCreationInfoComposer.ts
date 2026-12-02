import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetGuildCreationInfoComposerType = object;

export class GetGuildCreationInfoComposer implements IOutgoingPacket<GetGuildCreationInfoComposerType> {
    constructor(_params?: GetGuildCreationInfoComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
