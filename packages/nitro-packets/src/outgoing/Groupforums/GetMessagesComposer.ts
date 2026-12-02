import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetMessagesComposerType = {
    groupId: number;
    threadId: number;
    startIndex: number;
    amount: number;
};

export class GetMessagesComposer implements IOutgoingPacket<GetMessagesComposerType> {
    public constructor(private readonly params: GetMessagesComposerType) {}

    public compose() {
        return [
            this.params.groupId,
            this.params.threadId,
            this.params.startIndex,
            this.params.amount,
        ];
    }
}
