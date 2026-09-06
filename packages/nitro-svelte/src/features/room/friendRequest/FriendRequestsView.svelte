<script lang="ts">
    import { RoomObjectUserType } from '@nitrodevco/nitro-api';
    import { friends } from '#base/core/friends/friends.state.svelte';
    import { user } from '#base/core/user/user.state.svelte';
    import { roomUnits } from '#base/core/room/roomUnits.state.svelte';
    import RoomObjectMenuAnchor from '#base/ui/room/RoomObjectMenuAnchor.svelte';
    import FriendRequestBubble from './components/FriendRequestBubble.svelte';
    let dismissed: readonly number[] = $state.raw([]);
    const visible = $derived(
        friends.requests.flatMap(request => {
            if (
                dismissed.includes(request.playerId) ||
                user.ignoredUserIds.includes(request.playerId)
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

{#each visible as { request, unit } (request.playerId)}
    <RoomObjectMenuAnchor objectId={unit.objectId}>
        <FriendRequestBubble
            name={unit.name}
            accepting={friends.acceptingIds.includes(request.playerId)}
            onaccept={() => friends.respond(request.playerId, true)}
            ondecline={() => friends.respond(request.playerId, false)}
            onclose={() => (dismissed = [...dismissed, request.playerId])}
        />
    </RoomObjectMenuAnchor>
{/each}
{#if friends.error}
    <div
        role="alert"
        class="pointer-events-auto absolute top-3 right-3 max-w-[280px] rounded border border-black bg-[#333] p-3 text-xs text-white"
    >
        {friends.error}
        <button
            type="button"
            class="ml-2 underline"
            onclick={() => (friends.error = '')}>Dismiss</button
        >
    </div>
{/if}
