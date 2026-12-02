import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetGuildMembershipsComposerType = object;

export class GetGuildMembershipsComposer implements IOutgoingPacket<GetGuildMembershipsComposerType> {
    constructor(_params?: GetGuildMembershipsComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
