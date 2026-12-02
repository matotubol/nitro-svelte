import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readForumMessage } from '../../codec/groupforums/forumRecords';

export class UpdateMessageMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            groupId: wrapper.readInt(),
            threadId: wrapper.readInt(),
            message: readForumMessage(wrapper),
        };
    }
}

export type UpdateMessageMessageType = ReturnType<UpdateMessageMessage['parse']>;
