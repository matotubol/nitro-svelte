import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UnblockUserComposerType = { readonly userId: number };

export class UnblockUserComposer implements IOutgoingPacket<UnblockUserComposerType> {
    constructor(private readonly params: UnblockUserComposerType) {}

    public compose(): number[] {
        return [this.params.userId];
    }
}
