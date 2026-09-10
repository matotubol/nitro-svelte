import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readNumericId } from '../../../codec/readNumericId';

export type ItemDataUpdateMessageType = {
    objectId: number;
    state: string;
};

export class ItemDataUpdateMessage implements IIncomingPacket<ItemDataUpdateMessageType> {
    public parse(wrapper: IMessageDataWrapper): ItemDataUpdateMessageType {
        const packet: ItemDataUpdateMessageType = {
            objectId: readNumericId(wrapper),
            state: wrapper.readString(),
        };

        return packet;
    }
}
