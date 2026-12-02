import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../../codec/readPacketList';
import type { RoomAvatar } from './Data/IRoomAvatar';
import { UserParser } from './Data/UserParser';

export type UsersMessageType = { avatars: RoomAvatar[] };
export class UsersMessage implements IIncomingPacket<UsersMessageType> {
    public parse(wrapper: IMessageDataWrapper): UsersMessageType {
        return { avatars: readPacketList(wrapper, UserParser) };
    }
}
