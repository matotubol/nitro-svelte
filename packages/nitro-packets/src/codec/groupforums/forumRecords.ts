import {
    GuildForumState,
    GuildForumPermission,
    GuildForumList,
    type IMessageDataWrapper,
} from '@nitrodevco/nitro-api';

export function readForum(wrapper: IMessageDataWrapper) {
    return {
        groupId: wrapper.readInt(),
        name: wrapper.readString(),
        description: wrapper.readString(),
        icon: wrapper.readString(),
        totalThreads: wrapper.readInt(),
        leaderboardScore: wrapper.readInt(),
        totalMessages: wrapper.readInt(),
        unreadMessages: wrapper.readInt(),
        lastMessageId: wrapper.readInt(),
        lastMessageAuthorId: wrapper.readInt(),
        lastMessageAuthorName: wrapper.readString(),
        lastMessageSecondsAgo: wrapper.readInt(),
    };
}

export function readForumThread(wrapper: IMessageDataWrapper) {
    return {
        threadId: wrapper.readInt(),
        authorId: wrapper.readInt(),
        authorName: wrapper.readString(),
        subject: wrapper.readString(),
        isSticky: wrapper.readBoolean(),
        isLocked: wrapper.readBoolean(),
        createdSecondsAgo: wrapper.readInt(),
        totalMessages: wrapper.readInt(),
        unreadMessages: wrapper.readInt(),
        lastMessageId: wrapper.readInt(),
        lastMessageAuthorId: wrapper.readInt(),
        lastMessageAuthorName: wrapper.readString(),
        lastMessageSecondsAgo: wrapper.readInt(),
        state: readState(wrapper),
        moderatorId: wrapper.readInt(),
        moderatorName: wrapper.readString(),
        moderatedSecondsAgo: wrapper.readInt(),
    };
}

export function readForumMessage(wrapper: IMessageDataWrapper) {
    return {
        messageId: wrapper.readInt(),
        messageIndex: wrapper.readInt(),
        authorId: wrapper.readInt(),
        authorName: wrapper.readString(),
        authorFigure: wrapper.readString(),
        createdSecondsAgo: wrapper.readInt(),
        text: wrapper.readString(),
        state: readState(wrapper),
        moderatorId: wrapper.readInt(),
        moderatorName: wrapper.readString(),
        moderatedSecondsAgo: wrapper.readInt(),
        authorPostCount: wrapper.readInt(),
    };
}

function readState(wrapper: IMessageDataWrapper): GuildForumState {
    const state = wrapper.readByte();
    if (
        state !== GuildForumState.Normal &&
        state !== GuildForumState.Restored &&
        state !== GuildForumState.HiddenByAdmin &&
        state !== GuildForumState.HiddenByStaff
    )
        throw new RangeError('Unknown forum moderation state');
    return state;
}

export function readForumPermission(
    wrapper: IMessageDataWrapper,
): GuildForumPermission {
    const permission = wrapper.readInt();
    if (
        permission < GuildForumPermission.Everybody ||
        permission > GuildForumPermission.Owner
    )
        throw new RangeError('Unknown forum permission');
    return permission;
}

export function readForumListCode(wrapper: IMessageDataWrapper): GuildForumList {
    const code = wrapper.readInt();
    if (code < GuildForumList.MostActive || code > GuildForumList.MyForums)
        throw new RangeError('Unknown forum list');
    return code;
}
