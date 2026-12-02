import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readForumThread } from '../../codec/groupforums/forumRecords';

export class UpdateThreadMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            groupId: wrapper.readInt(),
            thread: readForumThread(wrapper),
        };
    }
}

export type UpdateThreadMessageType = ReturnType<UpdateThreadMessage['parse']>;
