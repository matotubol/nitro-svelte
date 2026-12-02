import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetExtendedProfileComposerType = { readonly userId: number };

export class GetExtendedProfileComposer implements IOutgoingPacket<GetExtendedProfileComposerType> {
    constructor(private readonly params: GetExtendedProfileComposerType) {}

    public compose(): number[] {
        return [this.params.userId];
    }
}
