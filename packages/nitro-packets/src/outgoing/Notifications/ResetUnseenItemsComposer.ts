import type { IOutgoingPacket, UnseenItemCategory } from '@nitrodevco/nitro-api';
export interface ResetUnseenItemsComposerType {
    category: UnseenItemCategory;
}
export class ResetUnseenItemsComposer implements IOutgoingPacket<ResetUnseenItemsComposerType> {
    constructor(private readonly params: ResetUnseenItemsComposerType) {}
    compose(): number[] {
        return [this.params.category];
    }
}
