import { windows } from '#base/runtime/windows/windows.state.svelte';
import { navigator } from './navigator.state.svelte';
import { NAVIGATOR_MYWORLD_VIEW } from './navigatorSearchCode';
import { room } from '#base/features/room/api';

/** Headless navigator actions; importing this never loads a view. */
export { roomSettings } from './settings/roomSettings.state.svelte';

export function openGroupSearch(): void {
    navigator.openSearch('groups');
    windows.show('navigator');
}

export function openMyRooms(): void {
    navigator.openSearch(NAVIGATOR_MYWORLD_VIEW);
    windows.show('navigator');
}

export function visitHomeRoom(): void {
    if (navigator.homeRoomId <= 0) return;
    windows.hide('navigator');
    room.enter(navigator.homeRoomId);
}

export function openRoomCreator(): void {
    navigator.openCreator();
    windows.show('navigator');
}

export function openOwnerRooms(name: string): void {
    navigator.openOwnerRooms(name);
    windows.show('navigator');
}
