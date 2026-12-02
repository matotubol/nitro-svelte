import type { GuildForumState, IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ModerateMessageComposerType = {
    groupId: number;
    threadId: number;
    messageId: number;
    state: GuildForumState;
};

export class ModerateMessageComposer implements IOutgoingPacket<ModerateMessageComposerType> {
    public constructor(private readonly params: ModerateMessageComposerType) {}

    public compose() {
        return [
            this.params.groupId,
            this.params.threadId,
            this.params.messageId,
            this.params.state,
        ];
    }
}
