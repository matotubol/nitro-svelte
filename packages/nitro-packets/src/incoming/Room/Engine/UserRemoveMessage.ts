import { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readNumericId } from '../../../codec/readNumericId';

export type UserRemoveMessageType = {
    objectId: number;
};

export class UserRemoveMessage implements IIncomingPacket<UserRemoveMessageType> {
    public parse(wrapper: IMessageDataWrapper): UserRemoveMessageType {
        const packet: UserRemoveMessageType = {
            objectId: readNumericId(wrapper),
        };

        return packet;
    }
}
