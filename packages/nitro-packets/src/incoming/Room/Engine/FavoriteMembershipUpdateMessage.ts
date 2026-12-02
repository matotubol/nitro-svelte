import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type FavoriteMembershipUpdateMessageType = {
    objectId: number;
    groupId: number;
    groupStatus: number;
    groupName: string;
};

export class FavoriteMembershipUpdateMessage implements IIncomingPacket<FavoriteMembershipUpdateMessageType> {
    public parse(wrapper: IMessageDataWrapper): FavoriteMembershipUpdateMessageType {
        return {
            objectId: wrapper.readInt(),
            groupId: wrapper.readInt(),
            groupStatus: wrapper.readInt(),
            groupName: wrapper.readString(),
        };
    }
}
