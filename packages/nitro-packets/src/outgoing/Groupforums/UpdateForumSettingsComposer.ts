import type { GuildForumPermission, IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UpdateForumSettingsComposerType = {
    groupId: number;
    readPermission: GuildForumPermission;
    postMessagePermission: GuildForumPermission;
    postThreadPermission: GuildForumPermission;
    moderatePermission: GuildForumPermission;
};

export class UpdateForumSettingsComposer implements IOutgoingPacket<UpdateForumSettingsComposerType> {
    public constructor(private readonly params: UpdateForumSettingsComposerType) {}

    public compose() {
        return [
            this.params.groupId,
            this.params.readPermission,
            this.params.postMessagePermission,
            this.params.postThreadPermission,
            this.params.moderatePermission,
        ];
    }
}
