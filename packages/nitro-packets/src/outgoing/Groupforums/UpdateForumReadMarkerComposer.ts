import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type UpdateForumReadMarkerComposerType = {
    markers: readonly {
        groupId: number;
        lastReadMessageId: number;
        markAll: boolean;
    }[];
};

export class UpdateForumReadMarkerComposer implements IOutgoingPacket<UpdateForumReadMarkerComposerType> {
    public constructor(private readonly params: UpdateForumReadMarkerComposerType) {}

    public compose() {
        return [
            this.params.markers.length,
            ...this.params.markers.flatMap(marker => [
                marker.groupId,
                marker.lastReadMessageId,
                marker.markAll,
            ]),
        ];
    }
}
