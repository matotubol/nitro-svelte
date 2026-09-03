<script lang="ts">
    import { untrack } from 'svelte';

    import { registerBackgroundHandlers } from '#base/features/background.svelte';
    import { loadOverlayFeature } from '#base/features/registry';
    import { roomFurnitureHandler } from '#base/core/room/handlers/roomFurniture.handler.svelte';
    import { roomEntryHandler } from '#base/core/room/handlers/roomEntry.handler.svelte';
    import { roomLifecycleHandler } from '#base/core/room/handlers/roomLifecycle.handler.svelte';
    import { roomMovementHandler } from '#base/core/room/handlers/roomMovement.handler.svelte';
    import { roomRightsHandler } from '#base/core/room/handlers/roomRights.handler.svelte';
    import { roomStackHeightsHandler } from '#base/core/room/handlers/roomStackHeights.handler.svelte';
    import { roomUsersHandler } from '#base/core/room/handlers/roomUsers.handler.svelte';
    import { userHandler } from '#base/core/user/user.handler.svelte';
    import { walletHandler } from '#base/core/user/wallet.handler.svelte';
    import { socket } from '#base/core/net/socket.svelte';
    import { user } from '#base/core/user/user.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import { wallet } from '#base/core/user/wallet.state.svelte';
    import GpuStatsOverlay from '#base/core/diagnostics/GpuStatsOverlay.svelte';
    import ChatView from '#base/features/chat';
    import {
        RoomDoorbellView,
        RoomDoorView,
        RoomWidgetsView,
    } from '#base/features/room';

    import FeatureHost from './FeatureHost.svelte';
    import GameDataBanner from './GameDataBanner.svelte';
    import ReconnectOverlay from './ReconnectOverlay.svelte';
    import RoomStageHost from './RoomStageHost.svelte';
    import ToolbarView from './toolbar/ToolbarView.svelte';

    // Handlers register during init; their $effects run in creation order,
    // so every subscription exists before the session effect below flushes
    // the buffered server traffic.
    userHandler();
    walletHandler();
    roomLifecycleHandler();
    roomEntryHandler();
    roomRightsHandler();
    roomFurnitureHandler();
    roomStackHeightsHandler();
    roomUsersHandler();
    roomMovementHandler();
    registerBackgroundHandlers();

    // Session handshake â€” re-runs per connection epoch, so a reconnected
    // session re-requests the own user and re-releases buffered traffic. The body
    // is untracked: setReady() moves the connection phase that sending reads, and a
    // tracked body would re-run the whole handshake on that write.
    $effect(() => {
        void socket.epoch;

        if (!socket.isAuthenticated) return;

        untrack(() => {
            user.refresh();
            wallet.refresh();
            socket.setReady();
        });
    });
</script>

<!-- The stage owns the whole screen; every piece of chrome floats over it in #ui-container,
     so opening a window never resizes the canvas or moves the camera (D-E1). -->
<RoomStageHost />
<div
    id="ui-container"
    class="pointer-events-none absolute top-0 left-0 z-10 size-full overflow-hidden"
>
    <!-- not a window: mounted unconditionally so its packet handlers are live
         before room entry, and inside #ui-container for the window z-index stack -->
    <RoomWidgetsView />
    <ChatView />
    <!-- door prompts and the doorbell are not windows: the server forwards players into
         locked rooms, and rights holders answer the bell, with everything else closed -->
    <RoomDoorView />
    <RoomDoorbellView />
    <FeatureHost />
    <!-- a band over the canvas, not a panel: the feature draws its own chrome (D-E1) -->
    {#if windows.isVisible('wired')}
        {#await loadOverlayFeature('wired') then View}
            <View />
        {/await}
    {/if}
    <ToolbarView />
    <GameDataBanner />
    <ReconnectOverlay />
    <!-- dev-only, self-gated on config renderer.debug.gpuStats -->
    <GpuStatsOverlay />
</div>
