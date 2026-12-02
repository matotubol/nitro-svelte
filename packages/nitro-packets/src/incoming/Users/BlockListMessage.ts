import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';
import { readPacketList } from '../../codec/readPacketList';

export type BlockListMessageType = { userIds: number[] };

export class BlockListMessage implements IIncomingPacket<BlockListMessageType> {
    public parse(wrapper: IMessageDataWrapper): BlockListMessageType {
        return { userIds: readPacketList(wrapper, row => row.readInt()) };
    }
}
