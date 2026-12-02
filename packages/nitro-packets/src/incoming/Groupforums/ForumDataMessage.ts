import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readForum, readForumPermission } from '../../codec/groupforums/forumRecords';

export class ForumDataMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            ...readForum(wrapper),
            readPermission: readForumPermission(wrapper),
            postMessagePermission: readForumPermission(wrapper),
            postThreadPermission: readForumPermission(wrapper),
            moderatePermission: readForumPermission(wrapper),
            readError: wrapper.readString(),
            postMessageError: wrapper.readString(),
            postThreadError: wrapper.readString(),
            moderateError: wrapper.readString(),
            reportError: wrapper.readString(),
            canChangeSettings: wrapper.readBoolean(),
            isStaff: wrapper.readBoolean(),
        };
    }
}

export type ForumDataMessageType = ReturnType<ForumDataMessage['parse']>;
