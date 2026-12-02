import { describe, expect, it } from 'vitest';
import {
    Byte,
    GuildForumList,
    GuildForumPermission,
    GuildForumState,
} from '@nitrodevco/nitro-api';
import type { IncomingPacketConstructor } from '@nitrodevco/nitro-api';
import {
    ForumDataMessage,
    ForumsListMessage,
    ForumThreadsMessage,
    ThreadMessagesMessage,
    PostMessageComposer,
    UpdateThreadComposer,
    UpdateForumReadMarkerComposer,
} from '@nitrodevco/nitro-packets';
import { incomingHeaderOf } from '#base/runtime/net/packetRegistry';
import {
    decodePackets,
    encodePacket,
    type WireValue,
} from '#base/runtime/net/wireCodec';

function parse<T extends object>(
    header: number,
    type: IncomingPacketConstructor<T>,
    fields: WireValue[],
): T {
    expect(incomingHeaderOf(type)).toBe(header);
    const [wrapper] = decodePackets(encodePacket(header, fields)).wrappers;
    const data = new type().parse(wrapper);
    expect(wrapper.bytesAvailable).toBe(false);
    return data;
}

const forum = [7, 'Writers', 'Our forum', 'b05114', 3, 4, 9, 1, 9, 8, 'Alice', 60];
const thread = [
    3,
    8,
    'Alice',
    'A topic',
    true,
    false,
    120,
    2,
    1,
    9,
    8,
    'Alice',
    60,
    new Byte(GuildForumState.Normal),
    0,
    '',
    0,
];
const post = [
    9,
    1,
    8,
    'Alice',
    'hd-180-1',
    60,
    'Hello',
    new Byte(GuildForumState.HiddenByAdmin),
    4,
    'Mod',
    2,
    5,
];

describe('guild forum wire contracts', () => {
    it('reads a directory row and the permission fields following that same row in the detail packet', () => {
        const directory = parse(1177, ForumsListMessage, [
            GuildForumList.MostActive,
            1,
            0,
            1,
            ...forum,
        ]);
        expect(directory.forums[0]).toEqual({
            groupId: 7,
            name: 'Writers',
            description: 'Our forum',
            icon: 'b05114',
            totalThreads: 3,
            leaderboardScore: 4,
            totalMessages: 9,
            unreadMessages: 1,
            lastMessageId: 9,
            lastMessageAuthorId: 8,
            lastMessageAuthorName: 'Alice',
            lastMessageSecondsAgo: 60,
        });
        expect(
            parse(1867, ForumDataMessage, [
                ...forum,
                0,
                1,
                2,
                3,
                '',
                'not_member',
                'not_admin',
                'not_owner',
                '',
                false,
                true,
            ]),
        ).toEqual({
            ...directory.forums[0],
            readPermission: GuildForumPermission.Everybody,
            postMessagePermission: GuildForumPermission.Members,
            postThreadPermission: GuildForumPermission.Admins,
            moderatePermission: GuildForumPermission.Owner,
            readError: '',
            postMessageError: 'not_member',
            postThreadError: 'not_admin',
            moderateError: 'not_owner',
            reportError: '',
            canChangeSettings: false,
            isStaff: true,
        });
    });

    it('reads both thread switches and the single moderation byte before the moderator ID', () => {
        const threads = parse(1831, ForumThreadsMessage, [7, 0, 1, ...thread]);
        expect(threads.threads[0]).toMatchObject({
            threadId: 3,
            isSticky: true,
            isLocked: false,
            subject: 'A topic',
            totalMessages: 2,
        });
        const messages = parse(3481, ThreadMessagesMessage, [7, 3, 0, 1, ...post]);
        expect(messages.messages[0]).toEqual({
            messageId: 9,
            messageIndex: 1,
            authorId: 8,
            authorName: 'Alice',
            authorFigure: 'hd-180-1',
            createdSecondsAgo: 60,
            text: 'Hello',
            state: GuildForumState.HiddenByAdmin,
            moderatorId: 4,
            moderatorName: 'Mod',
            moderatedSecondsAgo: 2,
            authorPostCount: 5,
        });
    });

    it('rejects unknown moderation states, settings and incomplete rows', () => {
        expect(() => parse(1177, ForumsListMessage, [0, 1, 0, -1])).toThrow();
        expect(() =>
            parse(1177, ForumsListMessage, [0, 1, 0, 1, 7, 'Writers']),
        ).toThrow();
        expect(() =>
            parse(1867, ForumDataMessage, [
                ...forum,
                9,
                1,
                2,
                3,
                '',
                '',
                '',
                '',
                '',
                false,
                false,
            ]),
        ).toThrow();
        expect(() =>
            parse(1831, ForumThreadsMessage, [
                7,
                0,
                1,
                ...thread.slice(0, 13),
                new Byte(99),
                0,
                '',
                0,
            ]),
        ).toThrow();
    });

    it('sends topic subjects, switches and counted read markers in client order', () => {
        expect(
            new PostMessageComposer({
                groupId: 7,
                threadId: 0,
                subject: 'Subject',
                text: 'Body',
            }).compose(),
        ).toEqual([7, 0, 'Subject', 'Body']);
        expect(
            new UpdateThreadComposer({
                groupId: 7,
                threadId: 3,
                isLocked: false,
                isSticky: true,
            }).compose(),
        ).toEqual([7, 3, true, false]);
        expect(
            new UpdateForumReadMarkerComposer({
                markers: [
                    { groupId: 7, lastReadMessageId: 9, markAll: false },
                    { groupId: 8, lastReadMessageId: 0, markAll: true },
                ],
            }).compose(),
        ).toEqual([2, 7, 9, false, 8, 0, true]);
    });
});
