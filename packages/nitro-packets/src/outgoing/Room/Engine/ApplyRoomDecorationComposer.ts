import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ApplyRoomDecorationComposerType = { itemId: number };

export class ApplyRoomDecorationComposer implements IOutgoingPacket<ApplyRoomDecorationComposerType> {
    public constructor(private params: ApplyRoomDecorationComposerType) {}

    public compose(): number[] {
        return [this.params.itemId];
    }
}
