import { GuildForumList, GuildForumState } from '@nitrodevco/nitro-api';
import {
    GetForumsListComposer,
    GetForumStatsComposer,
    GetMessagesComposer,
    GetThreadsComposer,
    ModerateMessageComposer,
    ModerateThreadComposer,
    PostMessageComposer,
    UpdateForumReadMarkerComposer,
    UpdateForumSettingsComposer,
    UpdateThreadComposer,
    type ForumDataMessageType,
    type ForumsListMessageType,
    type ForumThreadsMessageType,
    type PostMessageMessageType,
    type PostThreadMessageType,
    type ThreadMessagesMessageType,
    type UpdateForumSettingsComposerType,
} from '@nitrodevco/nitro-packets';
import { TimerBag } from '#base/lib/TimerBag';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';

export const PAGE_SIZE = 20;
type Thread = PostThreadMessageType['thread'];
type Route =
    | { page: 'directory'; list: GuildForumList; offset: number }
    | { page: 'threads'; groupId: number; offset: number }
    | { page: 'messages'; groupId: number; thread: Thread; offset: number };
type Mutation =
    | { action: 'post'; groupId: number; threadId: number }
    | { action: 'settings'; groupId: number; values: UpdateForumSettingsComposerType }
    | { action: 'markRead' }
    | { action: 'moderate'; groupId: number; threadId: number; messageId?: number };
type ForumDraft = { groupId: number; threadId: number; subject: string; text: string };

export class ForumsState {
    route = $state.raw<Route>({
        page: 'directory',
        list: GuildForumList.MostActive,
        offset: 0,
    });
    phase = $state<'idle' | 'loading' | 'ready' | 'failed' | 'denied'>('idle');
    directory = $state.raw<ForumsListMessageType | null>(null);
    forum = $state.raw<ForumDataMessageType | null>(null);
    topics = $state.raw<ForumThreadsMessageType | null>(null);
    posts = $state.raw<ThreadMessagesMessageType | null>(null);
    draft = $state<ForumDraft | null>(null);
    editingSettings = $state(false);
    pending = $state.raw<Mutation | null>(null);
    failure = $state<'denied' | 'unconfirmed' | null>(null);
    refusalMessage = $state('');
    private readonly reads = new TimerBag();
    private readonly writes = new TimerBag();

    openDirectory(list = GuildForumList.MostActive, offset = 0): void {
        this.route = { page: 'directory', list, offset };
        this.directory = null;
        this.forum = null;
        this.editingSettings = false;
        this.refresh();
    }

    openForum(groupId: number, offset = 0): void {
        if (this.forum?.groupId !== groupId) this.forum = null;
        this.route = { page: 'threads', groupId, offset };
        this.topics = null;
        this.editingSettings = false;
        this.refresh();
    }

    openThread(groupId: number, thread: Thread, offset = 0): void {
        this.route = { page: 'messages', groupId, thread, offset };
        this.posts = null;
        this.editingSettings = false;
        this.refresh();
    }

    refresh(): void {
        this.reads.disposeAll();
        if (!socket.isAuthenticated) {
            this.phase = 'idle';
            return;
        }
        const route = this.route;
        this.phase = 'loading';
        this.reads.timeout(() => {
            this.phase = 'failed';
        }, 10000);
        if (route.page === 'directory') {
            socket.send(
                new GetForumsListComposer({
                    listCode: route.list,
                    startIndex: route.offset,
                    amount: PAGE_SIZE,
                }),
            );
        } else {
            // Read access may have changed while the window was closed.
            socket.send(new GetForumStatsComposer({ groupId: route.groupId }));
        }
    }

    receiveDirectory(data: ForumsListMessageType): void {
        const route = this.route;
        if (
            route.page !== 'directory' ||
            route.list !== data.listCode ||
            route.offset !== data.startIndex
        )
            return;
        this.directory = data;
        this.ready();
    }

    receiveForum(data: ForumDataMessageType): void {
        const change = this.pending;
        if (
            change?.action === 'settings' &&
            change.groupId === data.groupId &&
            change.values.readPermission === data.readPermission &&
            change.values.postMessagePermission === data.postMessagePermission &&
            change.values.postThreadPermission === data.postThreadPermission &&
            change.values.moderatePermission === data.moderatePermission
        ) {
            this.finishWrite();
            this.editingSettings = false;
        }
        const route = this.route;
        if (route.page === 'directory' || route.groupId !== data.groupId) return;
        this.forum = data;
        if (data.readError) {
            this.reads.disposeAll();
            this.phase = 'denied';
            this.topics = null;
            this.posts = null;
            return;
        }
        const request = {
            groupId: data.groupId,
            startIndex: route.offset,
            amount: PAGE_SIZE,
        };
        if (route.page === 'threads') socket.send(new GetThreadsComposer(request));
        else
            socket.send(
                new GetMessagesComposer({
                    ...request,
                    threadId: route.thread.threadId,
                }),
            );
    }

    receiveThreads(data: ForumThreadsMessageType): void {
        const route = this.route;
        if (
            route.page !== 'threads' ||
            route.groupId !== data.groupId ||
            route.offset !== data.startIndex ||
            !this.forum ||
            this.forum.readError
        )
            return;
        this.topics = data;
        this.ready();
    }

    receiveMessages(data: ThreadMessagesMessageType): void {
        const route = this.route;
        if (
            route.page !== 'messages' ||
            route.groupId !== data.groupId ||
            route.thread.threadId !== data.threadId ||
            route.offset !== data.startIndex ||
            !this.forum ||
            this.forum.readError
        )
            return;
        this.posts = data;
        this.ready();
        const last = data.messages.at(-1);
        if (last)
            socket.send(
                new UpdateForumReadMarkerComposer({
                    markers: [
                        {
                            groupId: data.groupId,
                            lastReadMessageId: last.messageId,
                            markAll: false,
                        },
                    ],
                }),
            );
    }

    private ready(): void {
        this.reads.disposeAll();
        this.phase = 'ready';
    }

    markRead(): void {
        const rows =
            this.route.page === 'directory'
                ? this.directory?.forums
                : this.forum
                  ? [this.forum]
                  : undefined;
        const markers = rows
            ?.filter(row => row.unreadMessages > 0)
            .map(row => ({
                groupId: row.groupId,
                lastReadMessageId: row.lastMessageId,
                markAll: true,
            }));
        if (markers?.length && this.startWrite({ action: 'markRead' }))
            socket.send(new UpdateForumReadMarkerComposer({ markers }));
    }

    readMarkersUpdated(): void {
        if (this.pending?.action !== 'markRead') return;
        this.finishWrite();
        this.refresh();
    }

    beginPost(quote?: PostMessageMessageType['message']): void {
        const route = this.route;
        if (this.pending || !this.forum || route.page === 'directory') return;
        const threadId = route.page === 'messages' ? route.thread.threadId : 0;
        if (
            route.page === 'messages'
                ? route.thread.isLocked || this.forum.postMessageError
                : this.forum.postThreadError
        )
            return;
        if (this.draft?.groupId !== route.groupId || this.draft.threadId !== threadId)
            this.draft = { groupId: route.groupId, threadId, subject: '', text: '' };
        if (
            quote &&
            this.posts?.messages.some(post => post.messageId === quote.messageId) &&
            quote.text
        ) {
            const createdAt = new Intl.DateTimeFormat(undefined, {
                dateStyle: 'short',
                timeStyle: 'short',
            }).format(Date.now() - quote.createdSecondsAgo * 1000);
            const heading = i18n.t(
                'groupforum.compose.reply_template',
                '%CREATION_TIME% %AUTHOR_NAME% wrote:',
                { AUTHOR_NAME: quote.authorName, CREATION_TIME: createdAt },
            );
            const lines = quote.text
                .replace(/\r\n?/g, '\n')
                .replace(
                    /(?:^>[^\n]*(?:\n|$))+/gm,
                    i18n.t('groupforum.compose.skipped_quote', '[quote skipped]') +
                        '\n',
                )
                .trimEnd()
                .split('\n');
            const quoted = [heading, ...lines.map(line => '> ' + line), '', ''].join(
                '\n',
            );
            this.draft.text += (this.draft.text ? '\n' : '') + quoted;
        }
        this.failure = null;
    }

    submitPost(): void {
        const draft = this.draft;
        if (
            !draft ||
            !draft.text.trim() ||
            (!draft.threadId && !draft.subject.trim()) ||
            !this.startWrite({
                action: 'post',
                groupId: draft.groupId,
                threadId: draft.threadId,
            })
        )
            return;
        socket.send(
            new PostMessageComposer({
                groupId: draft.groupId,
                threadId: draft.threadId,
                subject: draft.subject.trim(),
                text: draft.text.trim(),
            }),
        );
    }

    private posted(groupId: number, threadId: number): boolean {
        if (
            this.pending?.action !== 'post' ||
            this.pending.groupId !== groupId ||
            this.pending.threadId !== threadId
        )
            return false;
        this.finishWrite();
        this.draft = null;
        return true;
    }

    receiveNewThread(data: PostThreadMessageType): void {
        if (
            this.posted(data.groupId, 0) &&
            this.route.page === 'threads' &&
            this.route.groupId === data.groupId
        )
            this.openThread(data.groupId, data.thread);
    }

    receiveNewMessage(data: PostMessageMessageType): void {
        const route = this.route;
        if (
            this.posted(data.groupId, data.threadId) &&
            route.page === 'messages' &&
            route.groupId === data.groupId &&
            route.thread.threadId === data.threadId
        ) {
            const count = data.message.messageIndex + 1;
            this.openThread(
                data.groupId,
                {
                    ...route.thread,
                    totalMessages: Math.max(count, route.thread.totalMessages),
                },
                Math.floor(data.message.messageIndex / PAGE_SIZE) * PAGE_SIZE,
            );
        }
    }

    saveSettings(data: UpdateForumSettingsComposerType): void {
        if (
            !this.forum?.canChangeSettings ||
            data.groupId !== this.forum.groupId ||
            !this.startWrite({
                action: 'settings',
                groupId: data.groupId,
                values: { ...data },
            })
        )
            return;
        socket.send(new UpdateForumSettingsComposer(data));
    }

    changeThread(thread: Thread, change: 'pin' | 'lock' | 'visibility'): void {
        if (!this.forum || this.forum.moderateError) return;
        const { groupId } = this.forum;
        if (
            !this.startWrite({ action: 'moderate', groupId, threadId: thread.threadId })
        )
            return;
        if (change === 'visibility')
            socket.send(
                new ModerateThreadComposer({
                    groupId,
                    threadId: thread.threadId,
                    state: this.nextVisibility(thread.state),
                }),
            );
        else
            socket.send(
                new UpdateThreadComposer({
                    groupId,
                    threadId: thread.threadId,
                    isSticky: change === 'pin' ? !thread.isSticky : thread.isSticky,
                    isLocked: change === 'lock' ? !thread.isLocked : thread.isLocked,
                }),
            );
    }

    changeMessage(message: PostMessageMessageType['message']): void {
        const route = this.route;
        if (!this.forum || this.forum.moderateError || route.page !== 'messages')
            return;
        const { groupId } = route;
        const threadId = route.thread.threadId;
        if (
            this.startWrite({
                action: 'moderate',
                groupId,
                threadId,
                messageId: message.messageId,
            })
        )
            socket.send(
                new ModerateMessageComposer({
                    groupId,
                    threadId,
                    messageId: message.messageId,
                    state: this.nextVisibility(message.state),
                }),
            );
    }

    private nextVisibility(state: number): GuildForumState {
        if (state > GuildForumState.Restored) return GuildForumState.Restored;
        return this.forum?.isStaff
            ? GuildForumState.HiddenByStaff
            : GuildForumState.HiddenByAdmin;
    }

    private updated(groupId: number, threadId: number, messageId?: number): void {
        const pending = this.pending;
        if (
            pending?.action === 'moderate' &&
            pending.groupId === groupId &&
            pending.threadId === threadId &&
            pending.messageId === messageId
        )
            this.finishWrite();
    }

    receiveThreadUpdate(data: PostThreadMessageType): void {
        this.updated(data.groupId, data.thread.threadId);
        const route = this.route;
        if (route.page === 'directory' || route.groupId !== data.groupId) return;
        if (route.page === 'messages' && route.thread.threadId === data.thread.threadId)
            this.route = { ...route, thread: data.thread };
        this.refresh();
    }

    receiveMessageUpdate(data: PostMessageMessageType): void {
        this.updated(data.groupId, data.threadId, data.message.messageId);
        const route = this.route;
        if (
            route.page === 'messages' &&
            route.groupId === data.groupId &&
            route.thread.threadId === data.threadId
        )
            this.refresh();
    }

    private startWrite(pending: Mutation): boolean {
        if (this.pending || !socket.isAuthenticated) return false;
        this.pending = pending;
        this.failure = null;
        this.refusalMessage = '';
        this.writes.timeout(() => {
            this.pending = null;
            this.failure = 'unconfirmed';
        }, 10000);
        return true;
    }

    private finishWrite(): void {
        this.writes.disposeAll();
        this.pending = null;
        this.failure = null;
    }

    denied(message?: string): void {
        if (this.pending) {
            this.finishWrite();
            this.failure = 'denied';
            this.refusalMessage = message ?? '';
        } else if (this.phase === 'loading') {
            this.reads.disposeAll();
            this.phase = 'denied';
        }
    }

    reset(): void {
        this.reads.disposeAll();
        this.finishWrite();
        this.route = { page: 'directory', list: GuildForumList.MostActive, offset: 0 };
        this.phase = 'idle';
        this.refusalMessage = '';
        this.directory = this.forum = this.topics = this.posts = this.draft = null;
        this.editingSettings = false;
    }
}

export const forums = new ForumsState();
