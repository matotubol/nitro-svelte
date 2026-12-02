import { GuildForumList, GuildForumPermission } from '@nitrodevco/nitro-api';
import type { ForumDataMessageType } from '@nitrodevco/nitro-packets';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { socket } from '#base/runtime/net/socket.svelte';
import { ForumsState, PAGE_SIZE } from '../forums.state.svelte';

const subject = new ForumsState();
function forum(groupId: number): ForumDataMessageType {
    return {
        groupId,
        name: 'Readers',
        description: '',
        icon: 'b09024s32024',
        totalThreads: 0,
        leaderboardScore: 0,
        totalMessages: 0,
        unreadMessages: 0,
        lastMessageId: 0,
        lastMessageAuthorId: 0,
        lastMessageAuthorName: '',
        lastMessageSecondsAgo: 0,
        readPermission: GuildForumPermission.Everybody,
        postMessagePermission: GuildForumPermission.Members,
        postThreadPermission: GuildForumPermission.Members,
        moderatePermission: GuildForumPermission.Admins,
        readError: '',
        postMessageError: '',
        postThreadError: '',
        moderateError: '',
        reportError: '',
        canChangeSettings: true,
        isStaff: false,
    };
}
beforeEach(() => {
    vi.useFakeTimers();
    socket.phase = 'ready';
    vi.spyOn(socket, 'send').mockImplementation(() => {});
});
afterEach(() => {
    subject.reset();
    socket.phase = 'idle';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('ignores stale group and page responses after navigation', () => {
    subject.openForum(5);
    subject.openForum(6, PAGE_SIZE);
    subject.receiveForum(forum(5));
    expect(subject.forum).toBeNull();
    subject.receiveForum(forum(6));
    subject.receiveThreads({ groupId: 6, startIndex: 0, threads: [] });
    expect(subject.phase).toBe('loading');
    subject.receiveThreads({ groupId: 6, startIndex: PAGE_SIZE, threads: [] });
    expect(subject.phase).toBe('ready');
    subject.openDirectory(GuildForumList.MyForums);
    subject.receiveForum(forum(6));
    expect(subject.forum).toBeNull();
    vi.advanceTimersByTime(10000);
    expect(subject.phase).toBe('failed');
});

it('keeps an unconfirmed or rejected post editable without automatically resending it', () => {
    subject.openForum(9);
    subject.receiveForum(forum(9));
    subject.receiveThreads({ groupId: 9, startIndex: 0, threads: [] });
    subject.beginPost();
    const draft = subject.draft!;
    draft.subject = 'A new discussion';
    draft.text = 'An example message for the forum.';
    subject.submitPost();
    const sends = vi.mocked(socket.send).mock.calls.length;
    subject.submitPost();
    vi.advanceTimersByTime(10000);
    expect(socket.send).toHaveBeenCalledTimes(sends);
    expect(subject.failure).toBe('unconfirmed');
    expect(subject.draft?.text).toBe(draft.text);
    subject.submitPost();
    subject.denied('Please wait before posting again.');
    expect(subject.pending).toBeNull();
    expect(subject.refusalMessage).toBe('Please wait before posting again.');
    expect(subject.draft?.subject).toBe(draft.subject);
});

it('finishes a settings write only on a matching authoritative permissions snapshot', () => {
    subject.openForum(9);
    const initial = forum(9);
    subject.receiveForum(initial);
    subject.saveSettings({ ...initial, readPermission: GuildForumPermission.Members });
    subject.receiveForum(initial);
    expect(subject.pending?.action).toBe('settings');
    subject.receiveForum({ ...initial, readPermission: GuildForumPermission.Members });
    expect(subject.pending).toBeNull();
});
