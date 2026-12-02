<script lang="ts">
    import { RoomObjectUserType } from '@nitrodevco/nitro-api';
    import { SvelteSet } from 'svelte/reactivity';
    import { friends, type FriendRequest } from '#base/features/friends/api';
    import { isPlayerBlocked, openProfile, user } from '#base/features/user/api';
    import { roomUnits } from '../roomUnits.state.svelte';
    import RoomObjectMenuAnchor from '#base/ui/room/RoomObjectMenuAnchor.svelte';
    import FriendRequestBubble from './components/FriendRequestBubble.svelte';
    const dismissed = new SvelteSet<FriendRequest>();
    $effect(() => {
        const requests = friends.requests;
        for (const request of dismissed)
            if (!requests.includes(request)) dismissed.delete(request);
    });
    const visible = $derived(
        friends.requests.flatMap(request => {
            if (
                dismissed.has(request) ||
                friends.acceptingIds.includes(request.playerId) ||
                user.ignoredUserIds.includes(request.playerId) ||
                isPlayerBlocked(request.playerId)
            )
                return [];
            const unit = roomUnits.all.find(
                unit =>
                    unit.webId === request.playerId &&
                    unit.userType === RoomObjectUserType.User,
            );
            return unit ? [{ request, unit }] : [];
        }),
    );
</script>

{#each visible as { request, unit } (request)}
    <RoomObjectMenuAnchor objectId={unit.objectId} placement="request">
        <FriendRequestBubble
            name={request.name}
            onaccept={() => friends.respond(request.playerId, true)}
            ondecline={() => friends.respond(request.playerId, false)}
            onprofile={() => openProfile(request.playerId)}
            onclose={() => dismissed.add(request)}
        />
    </RoomObjectMenuAnchor>
{/each}
