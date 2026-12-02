<script lang="ts">
    import { RoomObjectCategoryEnum, RoomObjectUserType } from '@nitrodevco/nitro-api';
    import { friends, relationshipKinds } from '#base/features/friends/api';
    import { isPlayerBlocked, user } from '#base/features/user/api';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';
    import RoomObjectAnchor from '#base/ui/room/RoomObjectAnchor.svelte';
    import { room } from '../room.state.svelte';
    import { roomUnits } from '../roomUnits.state.svelte';
    import RoomObjectNameBubble from './components/RoomObjectNameBubble.svelte';

    const { menuOpen = false }: { menuOpen?: boolean } = $props();
    let hovered = $state<number>();
    onRoomEvent(
        () => room.stage,
        'object-roll-over',
        ({ objectId, category }) => {
            hovered = category === RoomObjectCategoryEnum.Unit ? objectId : undefined;
        },
    );
    onRoomEvent(
        () => room.stage,
        'object-roll-out',
        ({ objectId, category }) => {
            if (category === RoomObjectCategoryEnum.Unit && hovered === objectId)
                hovered = undefined;
        },
    );
    onRoomEvent(
        () => room.stage,
        'object-selected',
        () => {
            hovered = undefined;
        },
    );
    onRoomEvent(
        () => room.stage,
        'object-deselected',
        () => {
            hovered = undefined;
        },
    );
    const unit = $derived(hovered === undefined ? undefined : roomUnits.unit(hovered));
    const player = $derived(unit?.userType === RoomObjectUserType.User);
</script>

{#if unit && !menuOpen}
    {#key unit.objectId}<RoomObjectAnchor
            category={RoomObjectCategoryEnum.Unit}
            objectId={unit.objectId}
            alignX={unit.userType === RoomObjectUserType.Pet ? 'bounds' : 'origin'}
        >
            <RoomObjectNameBubble
                name={unit.name}
                blocked={player && isPlayerBlocked(unit.webId)}
                relation={player
                    ? relationshipKinds.find(
                          k => k.type === friends.relationships[unit.webId],
                      )?.name
                    : undefined}
                person={unit.userType !== RoomObjectUserType.Pet}
                fade={unit.webId !== user.userId || !player}
            />
        </RoomObjectAnchor>{/key}
{/if}
