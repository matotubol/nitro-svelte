<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

    import { roomPick } from '#base/core/room/roomPick.state.svelte';

    import RoomObjectAnchor from './RoomObjectAnchor.svelte';

    /*
     * Numbered badges over whatever the room is being asked to point at (D-W18). Room
     * chrome, not editor chrome: it hangs off core/room's pick state and lives in the
     * widgets layer, so it is positioned against the canvas rather than against the
     * docked rail the picking was started from.
     */
    const furni = $derived(roomPick.furni);
    const players = $derived(roomPick.players);
</script>

{#each furni as pick, index (pick.furniId)}
    <RoomObjectAnchor
        category={RoomObjectCategoryEnum.Floor}
        objectId={pick.furniId}
        edge="top"
    >
        <div class="pick-badge" class:pulse={roomPick.hoveredObjectId === pick.furniId}>
            {index + 1}
        </div>
    </RoomObjectAnchor>
{/each}

{#each players as pick, index (pick.objectId)}
    <RoomObjectAnchor
        category={RoomObjectCategoryEnum.Unit}
        objectId={pick.objectId}
        edge="top"
    >
        <div
            class="pick-badge"
            class:pulse={roomPick.hoveredObjectId === pick.objectId}
        >
            {index + 1}
        </div>
    </RoomObjectAnchor>
{/each}

<style>
    .pick-badge {
        position: absolute;
        /* the anchor is a coordinate, so the badge centres itself over it */
        top: -10px;
        left: -10px;
        display: flex;
        width: 20px;
        height: 20px;
        align-items: center;
        justify-content: center;
        border: 1px solid white;
        border-radius: 9999px;
        background: #21c1e2;
        color: white;
        font-size: 11px;
        font-weight: 700;
        line-height: 1;
    }

    .pick-badge.pulse {
        animation: pick-pulse 700ms ease-in-out infinite;
    }

    @keyframes pick-pulse {
        50% {
            transform: scale(1.45);
        }
    }
</style>
