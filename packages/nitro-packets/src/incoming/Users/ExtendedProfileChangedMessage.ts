import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

export type ExtendedProfileChangedMessageType = { userId: number };

export class ExtendedProfileChangedMessage implements IIncomingPacket<ExtendedProfileChangedMessageType> {
    public parse(wrapper: IMessageDataWrapper): ExtendedProfileChangedMessageType {
        return { userId: wrapper.readInt() };
    }
}
