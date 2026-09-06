import type { IOutgoingPacket } from '@nitrodevco/nitro-api';

export type RequestFriendComposerType = {
    readonly playerId: number;
};

export class RequestFriendComposer implements IOutgoingPacket<RequestFriendComposerType> {
    private readonly playerId: number;

    public constructor({ playerId }: RequestFriendComposerType) {
        if (!Number.isInteger(playerId) || playerId <= 0 || playerId > 0x7fffffff)
            throw new RangeError('RequestFriendComposer requires a positive int32 account ID');

        this.playerId = playerId;
    }

    /** Custom Nitro/Turbo contract: one account ID, never a username or room object ID. */
    public compose(): number[] {
        return [this.playerId];
    }
}
