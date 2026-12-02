import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../codec/readPacketList';
export interface UnseenItemsEventMessageType {
    categories: { category: number; itemIds: number[] }[];
}
export class UnseenItemsEventMessage implements IIncomingPacket<UnseenItemsEventMessageType> {
    parse(wrapper: IMessageDataWrapper): UnseenItemsEventMessageType {
        return {
            categories: readPacketList(wrapper, row => ({
                category: row.readInt(),
                itemIds: readPacketList(row, item => item.readInt()),
            })),
        };
    }
}
