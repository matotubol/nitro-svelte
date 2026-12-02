import type { IMessageDataWrapper, IIncomingPacket } from '@nitrodevco/nitro-api';
import { readForum, readForumListCode } from '../../codec/groupforums/forumRecords';
import { readPacketList } from '../../codec/readPacketList';

export class ForumsListMessage implements IIncomingPacket {
    public parse(wrapper: IMessageDataWrapper) {
        return {
            listCode: readForumListCode(wrapper),
            totalAmount: wrapper.readInt(),
            startIndex: wrapper.readInt(),
            forums: readPacketList(wrapper, readForum),
        };
    }
}

export type ForumsListMessageType = ReturnType<ForumsListMessage['parse']>;
