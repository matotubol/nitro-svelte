import type { IOutgoingPacket } from '@nitrodevco/nitro-api';
export type SaveUserNftWardrobeComposerType = { id: string };
export class SaveUserNftWardrobeComposer implements IOutgoingPacket<SaveUserNftWardrobeComposerType> {
    constructor(private params: SaveUserNftWardrobeComposerType) {}
    compose(): (number | string | boolean)[] {
        return [this.params.id];
    }
}
