import {
    ForumDataMessage,
    ForumsListMessage,
    ForumThreadsMessage,
    NotificationDialogMessage,
    PostMessageMessage,
    PostThreadMessage,
    ThreadMessagesMessage,
    UnreadForumsCountMessage,
    UpdateMessageMessage,
    UpdateThreadMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import { forums } from '../forums.state.svelte';

export function forumHandler(): void {
    $effect(() => {
        const unsubscribe = connectionScope.onReset(() => forums.reset());
        return () => {
            unsubscribe();
            forums.reset();
        };
    });
    listen(ForumsListMessage, data => forums.receiveDirectory(data));
    listen(ForumDataMessage, data => forums.receiveForum(data));
    listen(ForumThreadsMessage, data => forums.receiveThreads(data));
    listen(ThreadMessagesMessage, data => forums.receiveMessages(data));
    listen(PostThreadMessage, data => forums.receiveNewThread(data));
    listen(PostMessageMessage, data => forums.receiveNewMessage(data));
    listen(UpdateThreadMessage, data => forums.receiveThreadUpdate(data));
    listen(UpdateMessageMessage, data => forums.receiveMessageUpdate(data));
    listen(UnreadForumsCountMessage, () => forums.readMarkersUpdated());
    listen(NotificationDialogMessage, data => {
        if (data.type === 'forums.error.access_denied')
            forums.denied(data.parameters.message);
    });
}
