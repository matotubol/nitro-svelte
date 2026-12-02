import {
    BlockListMessage,
    BlockUserUpdateMessage,
    UserObjectMessage,
    ExtendedProfileChangedMessage,
    FriendListUpdateMessage,
    ExtendedProfileMessage,
    GuildMembershipsMessage,
    HabboUserBadgesMessage,
    RelationshipStatusInfoEventMessage,
} from '@nitrodevco/nitro-packets';
import { friends } from '#base/features/friends/api';
import { showNotification } from '#base/features/notifications/api';
import { i18n } from '#base/runtime/localization/i18n.state.svelte';
import { listen } from '#base/runtime/net/listen.svelte';
import { connectionScope } from '#base/runtime/session/scopes';
import {
    clearPlayerDetails,
    updatePlayerDetails,
} from '../profile/playerDetails.state.svelte';
import { profile } from '../profile/profile.state.svelte';
import { playerBlocks } from '../playerBlocks.state.svelte';

export function profileHandler(): void {
    function reset() {
        playerBlocks.reset();
        profile.disconnect();
        clearPlayerDetails();
    }
    $effect(() => {
        const release = connectionScope.onReset(reset);
        return () => {
            release();
            reset();
        };
    });
    listen(UserObjectMessage, () => playerBlocks.initialize());
    listen(BlockListMessage, data => playerBlocks.receiveList(data.userIds));
    listen(BlockUserUpdateMessage, data => {
        if (playerBlocks.receiveUpdate(data)) {
            showNotification({
                message:
                    data.result === 1
                        ? i18n.t(
                              'notification.blocked_player',
                              'You have blocked this user.',
                          )
                        : i18n.t(
                              'notification.unblocked_player',
                              'You have unblocked this user.',
                          ),
            });
        }
    });
    listen(ExtendedProfileChangedMessage, data =>
        profile.refresh(data.userId, friends.needsRequestRefresh(data.userId)),
    );
    listen(FriendListUpdateMessage, data => {
        if (data.updates.length) profile.friendsChanged();
    });
    listen(ExtendedProfileMessage, data => profile.receive(data));
    listen(GuildMembershipsMessage, data => profile.receiveMemberships(data));
    listen(HabboUserBadgesMessage, data =>
        updatePlayerDetails(data.userId, { badges: data.badges }),
    );
    listen(RelationshipStatusInfoEventMessage, data =>
        updatePlayerDetails(data.userId, { relationships: data.entries }),
    );
}
