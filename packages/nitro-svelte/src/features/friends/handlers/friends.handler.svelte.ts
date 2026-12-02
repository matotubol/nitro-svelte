import {
    AcceptFriendResultMessage,
    FindFriendsProcessResultMessage,
    FollowFriendFailedMessage,
    FriendListFragmentMessage,
    FriendListUpdateMessage,
    FriendListUpdateActionType,
    FriendRequestsMessage,
    MessengerErrorMessage,
    MessengerInitMessage,
    ExtendedProfileMessage,
    NewFriendRequestMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';
import { listen } from '#base/runtime/net/listen.svelte';
import type { IMessengerFriend } from '@nitrodevco/nitro-packets';
import { friends } from '../friends.state.svelte';

const summarize = (friend: IMessengerFriend) => ({
    playerId: friend.playerId,
    name: friend.name,
    figure: friend.figure,
    gender: friend.gender,
    isOnline: friend.isOnline,
    canFollow: friend.canFollow,
    motto: friend.motto,
});

export const friendsHandler = (): void => {
    listen(FindFriendsProcessResultMessage, data =>
        friends.receiveFindResult(data.success),
    );
    listen(FollowFriendFailedMessage, () => friends.receiveFollowFailure());
    listen(UserObjectMessage, () => friends.initialize());
    listen(MessengerInitMessage, data =>
        friends.setFriendLimit(data.normalFriendLimit),
    );
    listen(ExtendedProfileMessage, data => friends.receiveProfile(data));
    listen(FriendListFragmentMessage, data =>
        friends.receiveFragment(
            data.totalFragments,
            data.fragmentIndex,
            data.fragment.map(friend => friend.playerId),
            Object.fromEntries(
                data.fragment.map(friend => [friend.playerId, friend.relationshipType]),
            ),
            data.fragment.map(summarize),
        ),
    );
    listen(FriendListUpdateMessage, data => {
        for (const update of data.updates)
            friends.updateFriend(
                update.friendId,
                update.actionType !== FriendListUpdateActionType.Removed,
                update.friend?.relationshipType,
                update.friend ? summarize(update.friend) : undefined,
                update.actionType === FriendListUpdateActionType.Added,
            );
    });
    listen(FriendRequestsMessage, data => friends.receiveRequests(data.requests, true));
    listen(NewFriendRequestMessage, data => friends.receiveRequests([data.request]));
    listen(AcceptFriendResultMessage, data => {
        for (const failure of data.failures)
            friends.acceptFailed(failure.playerId, failure.errorCode);
    });
    listen(MessengerErrorMessage, data => friends.requestFailed(data.errorCode));
};
