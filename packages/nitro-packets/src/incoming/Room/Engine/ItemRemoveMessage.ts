import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readNumericId } from '../../../codec/readNumericId';

export type ItemRemoveMessageType = {
    objectId: number;
    pickerId: number;
};

export class ItemRemoveMessage implements IIncomingPacket<ItemRemoveMessageType> {
    public parse(wrapper: IMessageDataWrapper): ItemRemoveMessageType {
        const packet: ItemRemoveMessageType = {
            objectId: readNumericId(wrapper),
            pickerId: wrapper.readInt(),
        };

        return packet;
    }
}
