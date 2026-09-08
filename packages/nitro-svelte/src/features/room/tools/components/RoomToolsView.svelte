<script lang="ts">
    import { roomSettings } from '#base/features/navigator/api';
    import { room } from '#base/features/room/room.state.svelte';
    import { onRoomEvent } from '#base/runtime/stage/stageEvents.svelte';
    import RoomToolsPanel from './RoomToolsPanel.svelte';
    import { chat } from '../../chat/chat.state.svelte';

    let zoomLevel = $state(1);
    function updateZoom() {
        zoomLevel = room.stage?.camera.isZoomedIn ? 1 : 0.5;
    }
    function zoom(direction: 'in' | 'out') {
        const camera = room.stage?.camera;
        if (!camera) return;
        if (direction === 'in') camera.zoomIn();
        else camera.zoomOut();
        updateZoom();
    }
    onRoomEvent(() => room.stage, 'wheel', updateZoom);
</script>

<div class="absolute bottom-[55px] -left-[2px]">
    <RoomToolsPanel
        {zoomLevel}
        onSettings={room.isOwner && room.id
            ? () => roomSettings.requestRoomSettings(room.id!)
            : undefined}
        onZoomIn={() => zoom('in')}
        onZoomOut={() => zoom('out')}
        onChatHistory={() => chat.toggleHistory()}
    />
</div>
