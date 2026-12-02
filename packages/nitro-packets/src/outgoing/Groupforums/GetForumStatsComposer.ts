import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetForumStatsComposerType = {
    groupId: number;
};

export class GetForumStatsComposer implements IOutgoingPacket<GetForumStatsComposerType> {
    public constructor(private readonly params: GetForumStatsComposerType) {}

    public compose() {
        return [this.params.groupId];
    }
}
