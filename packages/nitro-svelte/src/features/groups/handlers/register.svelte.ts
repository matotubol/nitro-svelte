import { profileGroupHandler } from './profileGroup.handler.svelte';
import type { ProfileGroupSelection } from '../profileGroupSelection.state.svelte';
import { groupsHandler } from './groups.handler.svelte';

export function registerGroupSessionHandlers() {
    groupsHandler();
}

export function registerProfileGroupHandlers(selection: ProfileGroupSelection) {
    profileGroupHandler(selection);
}
