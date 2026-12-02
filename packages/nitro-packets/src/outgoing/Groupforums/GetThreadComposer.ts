import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetThreadComposerType = {
    groupId: number;
    threadId: number;
};

export class GetThreadComposer implements IOutgoingPacket<GetThreadComposerType> {
    public constructor(private readonly params: GetThreadComposerType) {}

    public compose() {
        return [this.params.groupId, this.params.threadId];
    }
}
