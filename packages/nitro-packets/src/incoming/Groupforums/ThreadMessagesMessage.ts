import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readForumMessage } from '../../codec/groupforums/forumRecords';
import { readPacketList } from '../../codec/readPacketList';

export class ThreadMessagesMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            groupId: wrapper.readInt(),
            threadId: wrapper.readInt(),
            startIndex: wrapper.readInt(),
            messages: readPacketList(wrapper, readForumMessage),
        };
    }
}

export type ThreadMessagesMessageType = ReturnType<ThreadMessagesMessage['parse']>;
