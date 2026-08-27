import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

import type { ChatBody } from './Data/ChatBodyParser';
import { ChatBodyParser } from './Data/ChatBodyParser';

export type ChatMessageType = ChatBody;

export class ChatMessage implements IIncomingPacket<ChatMessageType> {
    public parse(wrapper: IMessageDataWrapper): ChatMessageType {
        return ChatBodyParser(wrapper);
    }
}
