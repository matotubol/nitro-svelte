import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

import type { ChatBody } from './Data/ChatBodyParser';
import { ChatBodyParser } from './Data/ChatBodyParser';

export type ShoutMessageType = ChatBody;

// ShoutMessageComposer derives from ChatMessageComposer server-side, so the body is
// identical.
export class ShoutMessage implements IIncomingPacket<ShoutMessageType> {
    public parse(wrapper: IMessageDataWrapper): ShoutMessageType {
        return ChatBodyParser(wrapper);
    }
}
