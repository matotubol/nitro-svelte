<script lang="ts">
    import { RoomObjectCategoryEnum } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import { room } from '#base/core/room/room.state.svelte';
    import { roomSelection } from '#base/core/room/roomSelection.state.svelte';
    import { roomUnits } from '#base/core/room/roomUnits.state.svelte';
    import { onRoomEvent } from '#base/core/stage/stageEvents.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import FloatingPanel from '#base/ui/FloatingPanel.svelte';

    import { readFurniInfo } from '../roomObjectInfo';
    import RoomObjectAnchor from './RoomObjectAnchor.svelte';
    import RoomObjectInfostandFurni from './RoomObjectInfostandFurni.svelte';
    import RoomObjectInfostandUnit from './RoomObjectInfostandUnit.svelte';

    /** doubles as the window-manager id, so the panel gets focus and stacking free */
    const WINDOW_ID = 'roomInfostand';

    // Re-opening listens to the bus, not the snapshot: clicking the same object twice is
    // an event, and level-triggered state cannot express it.
    onRoomEvent(
        () => room.stage,
        'object-selected',
        () => windows.show(WINDOW_ID),
    );

    const selected = $derived(roomSelection.selected);
    const isUnit = $derived(selected?.category === RoomObjectCategoryEnum.Unit);

    const unit = $derived(
        selected && isUnit ? roomUnits.unit(selected.objectId) : undefined,
    );
    const furni = $derived(
        selected && !isUnit && room.stage
            ? readFurniInfo(room.stage, selected.objectId, selected.category)
            : undefined,
    );

    const title = $derived(unit?.name ?? furni?.name ?? '');
</script>

{#if selected && windows.isVisible(WINDOW_ID) && (unit || furni)}
    <RoomObjectAnchor category={selected.category} objectId={selected.objectId}>
        <!-- offset off the anchor point, then the player's drag owns it from there -->
        <FloatingPanel
            id={WINDOW_ID}
            title={title || i18n.t('infostand.title', 'Info')}
            initialX={12}
            initialY={12}
        >
            {#if unit}
                <RoomObjectInfostandUnit {unit} />
            {:else if furni}
                <RoomObjectInfostandFurni info={furni} objectId={selected.objectId} />
            {/if}
        </FloatingPanel>
    </RoomObjectAnchor>
{/if}
