import {
    GroupDetailsChangedMessage,
    HabboGroupDeactivatedMessage,
    HabboGroupDetailsMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import type { ProfileGroupSelection } from '../profileGroupSelection.state.svelte';

export function profileGroupHandler(selection: ProfileGroupSelection) {
    listen(HabboGroupDetailsMessage, group => selection.receive(group));
    listen(GroupDetailsChangedMessage, change => {
        if (change.guildId === selection.guildId) selection.select(change.guildId);
    });
    listen(HabboGroupDeactivatedMessage, change => {
        if (change.guildId === selection.guildId) selection.reset();
    });
}
