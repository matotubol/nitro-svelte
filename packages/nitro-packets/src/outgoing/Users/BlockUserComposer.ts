import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type BlockUserComposerType = { readonly userId: number };

export class BlockUserComposer implements IOutgoingPacket<BlockUserComposerType> {
    constructor(private readonly params: BlockUserComposerType) {}

    public compose(): number[] {
        return [this.params.userId];
    }
}
