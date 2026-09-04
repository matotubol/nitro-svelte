import type { IIncomingPacket, IMessageDataWrapper } from '@nitrodevco/nitro-api';

import type { ChatBody } from './Data/ChatBodyParser';
import { ChatBodyParser } from './Data/ChatBodyParser';

export type WhisperMessageType = ChatBody;

// WhisperMessageComposer derives from ChatMessageComposer server-side, so the body is
// identical.
export class WhisperMessage implements IIncomingPacket<WhisperMessageType> {
    public parse(wrapper: IMessageDataWrapper): WhisperMessageType {
        return ChatBodyParser(wrapper);
    }
}
