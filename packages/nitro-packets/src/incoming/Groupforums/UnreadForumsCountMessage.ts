import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';

export class UnreadForumsCountMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            unreadForumsCount: wrapper.readInt(),
        };
    }
}

export type UnreadForumsCountMessageType = ReturnType<
    UnreadForumsCountMessage['parse']
>;
