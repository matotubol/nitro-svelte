import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetGuildEditorDataComposerType = object;

export class GetGuildEditorDataComposer implements IOutgoingPacket<GetGuildEditorDataComposerType> {
    constructor(_params?: GetGuildEditorDataComposerType) {}

    public compose(): (number | string | boolean)[] {
        return [];
    }
}
