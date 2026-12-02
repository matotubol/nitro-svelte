<script lang="ts">
    import { room } from '#base/features/room/room.state.svelte';

    import RoomGuildFurnitureMenu from './RoomGuildFurnitureMenu.svelte';
    import RoomPresentView from './RoomPresentView.svelte';
    import InfostandView from './infostand/InfostandView.svelte';
    import AvatarInfoView from './avatarInfo/AvatarInfoView.svelte';
    import FriendRequestsView from './friendRequest/FriendRequestsView.svelte';
    import RoomToolsView from './tools/components/RoomToolsView.svelte';

    /*
     * Room-anchored DOM overlays, positioned per frame by RoomObjectAnchor. No packet
     * bridge of its own: unit identity is features/room/roomUnits, so the entry burst is
     * caught whether or not an overlay is mounted.
     */
</script>

<div class="pointer-events-none absolute inset-0 overflow-hidden">
    <!-- One overlay lifetime per room visit: phase leaves and re-enters isInRoom inside a
         single packet handler, so the stage is the identity that changes. -->
    {#key room.stage}
        {#if room.isInRoom}
            <RoomToolsView />
            <AvatarInfoView />
            <InfostandView />
            <RoomPresentView />
            <RoomGuildFurnitureMenu />
            <FriendRequestsView />
        {/if}
    {/key}
</div>
