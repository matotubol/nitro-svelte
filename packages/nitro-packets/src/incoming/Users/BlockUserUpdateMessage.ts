import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type BlockUserUpdateMessageType = { result: number; userId: number };

export class BlockUserUpdateMessage implements IIncomingPacket<BlockUserUpdateMessageType> {
    public parse(wrapper: IMessageDataWrapper): BlockUserUpdateMessageType {
        return { result: wrapper.readInt(), userId: wrapper.readInt() };
    }
}
