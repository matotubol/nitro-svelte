import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
export type BannedUsersFromRoomEventMessageType = { roomId: number; bannedUsers: {userId: number; userName: string}[] };
export class BannedUsersFromRoomEventMessage implements IIncomingPacket<BannedUsersFromRoomEventMessageType> {
    public parse(wrapper: IMessageDataWrapper): BannedUsersFromRoomEventMessageType {
        const roomId = wrapper.readInt();
        const count = wrapper.readInt();
        const bannedUsers: BannedUsersFromRoomEventMessageType['bannedUsers'] = [];
        for (let index = 0; index < count; index++) bannedUsers.push({userId: wrapper.readInt(), userName: wrapper.readString()});
        return {roomId, bannedUsers};
    }
}
