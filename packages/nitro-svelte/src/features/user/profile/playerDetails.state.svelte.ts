import { SvelteMap } from 'svelte/reactivity';
import type { GuildInfo } from '@nitrodevco/nitro-api';
import {
    GetSelectedBadgesComposer,
    GetRelationshipStatusInfoComposer,
    type HabboUserBadgesMessageType,
    type RelationshipStatusInfoEventMessageType,
} from '@nitrodevco/nitro-packets';
import { config } from '#base/runtime/config/config.state.svelte';
import { socket } from '#base/runtime/net/socket.svelte';

type Details = {
    /** Undefined until disclosed, null once the server confirms there is no favourite. */
    favouriteGroup?: GuildInfo | null;
    badgeRank?: number;
    badges?: HabboUserBadgesMessageType['badges'];
    relationships?: RelationshipStatusInfoEventMessageType['entries'];
};
const details = new SvelteMap<number, Details>();

export function requestPlayerDetails(userId: number): void {
    socket.send(new GetSelectedBadgesComposer({ userId }));
    requestRelationships(userId);
}

export function requestRelationships(userId: number): void {
    if (config.values['relationship.status.enabled'] !== false)
        socket.send(new GetRelationshipStatusInfoComposer({ userId }));
}

export function updatePlayerDetails(userId: number, patch: Details): void {
    const next = { ...details.get(userId), ...patch };
    details.delete(userId);
    details.set(userId, next);
    const oldest = details.keys().next();
    if (details.size > 64 && !oldest.done) details.delete(oldest.value);
}
export const getPlayerDetails = (userId: number) => details.get(userId);
export const clearPlayerDetails = (): void => details.clear();
