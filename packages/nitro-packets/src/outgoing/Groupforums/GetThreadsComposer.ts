import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetThreadsComposerType = {
    groupId: number;
    startIndex: number;
    amount: number;
};

export class GetThreadsComposer implements IOutgoingPacket<GetThreadsComposerType> {
    public constructor(private readonly params: GetThreadsComposerType) {}

    public compose() {
        return [this.params.groupId, this.params.startIndex, this.params.amount];
    }
}
