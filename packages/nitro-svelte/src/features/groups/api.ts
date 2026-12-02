import { windows } from '#base/runtime/windows/windows.state.svelte';
import { groups } from './groups.state.svelte';

export function openGroup(guildId: number) {
    if (!Number.isSafeInteger(guildId) || guildId <= 0) return;
    groups.openDetail(guildId);
    windows.show('groups');
}

export const ownGuilds = () => groups.memberships;

export function refreshGuilds(guildId?: number) {
    groups.refreshMemberships(guildId);
}

export function joinFromFurniture(guildId: number) {
    groups.requestJoin(guildId, true);
}

export function openGroupCreation() {
    groups.openCreation();
    windows.show('groups');
}
