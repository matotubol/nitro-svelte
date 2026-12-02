import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readForumThread } from '../../codec/groupforums/forumRecords';
import { readPacketList } from '../../codec/readPacketList';

export class ForumThreadsMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            groupId: wrapper.readInt(),
            startIndex: wrapper.readInt(),
            threads: readPacketList(wrapper, readForumThread),
        };
    }
}

export type ForumThreadsMessageType = ReturnType<ForumThreadsMessage['parse']>;
