import type { IOutgoingPacket, UnseenItemCategory } from '@nitrodevco/nitro-api';

export type ResetUnseenItemIdsComposerType = {
    category: UnseenItemCategory;
    itemIds: readonly number[];
};

export class ResetUnseenItemIdsComposer implements IOutgoingPacket<ResetUnseenItemIdsComposerType> {
    constructor(private readonly params: ResetUnseenItemIdsComposerType) {}
    compose(): number[] {
        return [
            this.params.category,
            this.params.itemIds.length,
            ...this.params.itemIds,
        ];
    }
}
