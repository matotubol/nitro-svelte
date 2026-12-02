import type { GuildForumList, IOutgoingPacket } from '@nitrodevco/nitro-api';

export type GetForumsListComposerType = {
    listCode: GuildForumList;
    startIndex: number;
    amount: number;
};

export class GetForumsListComposer implements IOutgoingPacket<GetForumsListComposerType> {
    public constructor(private readonly params: GetForumsListComposerType) {}

    public compose() {
        return [this.params.listCode, this.params.startIndex, this.params.amount];
    }
}
