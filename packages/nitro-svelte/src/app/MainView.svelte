<script lang="ts">
    import { registerSession } from '#base/app/session/registerSession.svelte';
    import { LandingView } from '#base/features/landing';

    import GpuStatsOverlay from '#base/app/diagnostics/GpuStatsOverlay.svelte';
    import { room } from '#base/features/room/api';
    import {
        ChatView,
        ChatInput,
        RoomDoorbellView,
        RoomDoorView,
        RoomOverlaysView,
        TradingNoticeView,
    } from '#base/features/room';
    import { purseDockClearance, PurseView, RespectDialog } from '#base/features/user';

    import { NotificationStack } from '#base/features/notifications';
    import FeatureHost from './FeatureHost.svelte';
    import GameDataBanner from './GameDataBanner.svelte';
    import ReconnectOverlay from './ReconnectOverlay.svelte';
    import RoomStageHost from './RoomStageHost.svelte';
    import ToolbarView from '#base/app/toolbar/ToolbarView.svelte';

    registerSession();
</script>

<!-- The stage owns the whole screen; every piece of chrome floats over it in #ui-container,
     so opening a window never resizes the canvas or moves the camera. -->
<RoomStageHost />
<div
    id="ui-container"
    class="pointer-events-none absolute top-0 left-0 z-10 size-full overflow-hidden"
    style:--purse-clearance="{purseDockClearance}px"
>
    {#if !room.isInRoom}<LandingView />{/if}
    <PurseView />
    <RespectDialog />
    <!-- not a window: mounted unconditionally so its packet handlers are live
         before room entry, and inside #ui-container for the window z-index stack -->
    <RoomOverlaysView />
    <ChatView />
    <!-- door prompts and the doorbell are not windows: the server forwards players into
         locked rooms, and rights holders answer the bell, with everything else closed -->
    <RoomDoorView />
    <RoomDoorbellView />
    <FeatureHost />
    <NotificationStack top={purseDockClearance} />
    <TradingNoticeView />
    <ToolbarView>
        {#snippet chat()}
            {#key room.stage}
                {#if room.isInRoom}<ChatInput />{/if}
            {/key}
        {/snippet}
    </ToolbarView>
    <GameDataBanner />
    <ReconnectOverlay />
    <!-- dev-only, self-gated on config renderer.debug.gpuStats -->
    <GpuStatsOverlay />
</div>
