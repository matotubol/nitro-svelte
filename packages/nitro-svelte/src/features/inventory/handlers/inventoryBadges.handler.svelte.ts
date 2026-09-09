import {
    BadgeReceivedEventMessage,
    BadgesEventMessage,
    HabboUserBadgesMessage,
} from '@nitrodevco/nitro-packets';
import { user } from '#base/features/user/api';
import { listen } from '#base/runtime/net/listen.svelte';
import { socket } from '#base/runtime/net/socket.svelte';
import { BadgeInventoryFragments } from '../inventoryBadge';
import { inventoryBadges } from '../inventoryBadges.state.svelte';

export const inventoryBadgesHandler = (): void => {
    const fragments = new BadgeInventoryFragments();
    listen(BadgesEventMessage, data => {
        const badges = fragments.accept(
            socket.epoch,
            data.totalFragments,
            data.fragmentNo,
            data.badges,
        );
        if (badges) inventoryBadges.loadBadges(badges);
    });
    listen(BadgeReceivedEventMessage, data => inventoryBadges.receiveBadge(data));
    listen(HabboUserBadgesMessage, data => {
        if (data.userId === user.userId) inventoryBadges.applyEquipped(data.badges);
    });
};
