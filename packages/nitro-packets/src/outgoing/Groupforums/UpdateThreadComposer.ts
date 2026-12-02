import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UpdateThreadComposerType = {
    groupId: number;
    threadId: number;
    isSticky: boolean;
    isLocked: boolean;
};

export class UpdateThreadComposer implements IOutgoingPacket<UpdateThreadComposerType> {
    public constructor(private readonly params: UpdateThreadComposerType) {}

    public compose() {
        return [
            this.params.groupId,
            this.params.threadId,
            this.params.isSticky,
            this.params.isLocked,
        ];
    }
}
