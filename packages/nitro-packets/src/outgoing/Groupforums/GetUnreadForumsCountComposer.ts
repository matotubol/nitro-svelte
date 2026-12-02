import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetUnreadForumsCountComposerType = object;

export class GetUnreadForumsCountComposer implements IOutgoingPacket<GetUnreadForumsCountComposerType> {
    public constructor(_params?: GetUnreadForumsCountComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
