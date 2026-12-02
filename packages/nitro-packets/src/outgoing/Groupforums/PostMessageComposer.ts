import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type PostMessageComposerType = {
    groupId: number;
    threadId: number;
    subject: string;
    text: string;
};

export class PostMessageComposer implements IOutgoingPacket<PostMessageComposerType> {
    public constructor(private readonly params: PostMessageComposerType) {}

    public compose() {
        return [
            this.params.groupId,
            this.params.threadId,
            this.params.subject,
            this.params.text,
        ];
    }
}
