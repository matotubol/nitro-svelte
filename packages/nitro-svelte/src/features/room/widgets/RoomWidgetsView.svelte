<script lang="ts">
    import { room } from '#base/core/room/room.state.svelte';

    import RoomObjectInfostand from './components/RoomObjectInfostand.svelte';
    import RoomObjectMenu from './components/RoomObjectMenu.svelte';
    import RoomPickBadges from './components/RoomPickBadges.svelte';

    /*
     * Room-anchored DOM overlays, positioned per frame by RoomObjectAnchor. No packet
     * bridge of its own: unit identity is core/room/roomUnits, so the entry burst is
     * caught whether or not a widget is mounted.
     */
</script>

<div class="pointer-events-none absolute inset-0 overflow-hidden">
    <!-- One widget lifetime per room visit: phase leaves and re-enters isInRoom inside a
         single packet handler, so the stage is the identity that changes. -->
    {#key room.stage}
        {#if room.isInRoom}
            <RoomObjectMenu />
            <RoomObjectInfostand />
            <!-- numbered badges while the editor is asking the room a question -->
            <RoomPickBadges />
        {/if}
    {/key}
</div>
