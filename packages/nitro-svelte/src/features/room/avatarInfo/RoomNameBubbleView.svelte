<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

    import { room } from '#base/features/room/room.state.svelte';
    import { roomSelection } from '#base/features/room/roomSelection.state.svelte';
    import { roomUnits } from '#base/features/room/roomUnits.state.svelte';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';

    import RoomObjectAnchor from '#base/ui/room/RoomObjectAnchor.svelte';
    import RoomObjectNameBubble from './components/RoomObjectNameBubble.svelte';

    const { menuOpen = false }: { menuOpen?: boolean } = $props();

    // Hover has no meaning outside this component, so it dies with the widget — unlike
    // selection, which is a room-lifetime fact.
    let hoveredId = $state.raw<number | undefined>(undefined);

    onRoomEvent(
        () => room.stage,
        'object-roll-over',
        ({ objectId, category }) => {
            if (category !== RoomObjectCategoryEnum.Unit) return;

            hoveredId = objectId;
        },
    );

    onRoomEvent(
        () => room.stage,
        'object-roll-out',
        ({ objectId, category }) => {
            // a roll-out for an avatar we already stopped tracking would clear the
            // bubble the pointer has since moved onto
            if (category !== RoomObjectCategoryEnum.Unit || hoveredId !== objectId)
                return;

            hoveredId = undefined;
        },
    );

    const selected = $derived(roomSelection.selected);
    // a selected avatar owns the bubble; hover only speaks when nothing is selected
    const targetId = $derived(
        selected?.category === RoomObjectCategoryEnum.Unit
            ? selected.objectId
            : hoveredId,
    );
    const unit = $derived(
        targetId === undefined ? undefined : roomUnits.unit(targetId),
    );
</script>

{#if !menuOpen && targetId !== undefined && unit}
    <RoomObjectAnchor category={RoomObjectCategoryEnum.Unit} objectId={targetId}>
        <RoomObjectNameBubble name={unit.name} />
    </RoomObjectAnchor>
{/if}
