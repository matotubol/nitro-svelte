import { GuildForumList } from '@nitrodevco/nitro-api';
import { windows } from '#base/runtime/windows/windows.state.svelte';
import { forums } from './forums.state.svelte';

export function openGroupForum(groupId: number): void {
    forums.openForum(groupId);
    windows.show('forums');
}

export function openForumDirectory(): void {
    forums.openDirectory(GuildForumList.MyForums);
    windows.show('forums');
}
