import type { GuildForumState, IOutgoingPacket } from '@nitrodevco/nitro-api';

export type ModerateThreadComposerType = {
    groupId: number;
    threadId: number;
    state: GuildForumState;
};

export class ModerateThreadComposer implements IOutgoingPacket<ModerateThreadComposerType> {
    public constructor(private readonly params: ModerateThreadComposerType) {}

    public compose() {
        return [this.params.groupId, this.params.threadId, this.params.state];
    }
}
