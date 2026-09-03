<script lang="ts">
    import { untrack } from 'svelte';

    import { registerBackgroundHandlers } from '#base/features/background.svelte';
    import { loadDockedFeature } from '#base/features/registry';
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
    import { i18n } from '#base/core/i18n.state.svelte';
    import { user } from '#base/core/user/user.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import DockRail from '#base/ui/DockRail.svelte';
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

<!--
    The shell is a flex row (D-W17): the stage host gives up its width to a docked rail,
    and the engine's own ResizeObserver and camera follow — nothing here measures the
    canvas. The toolbar and every floating window stay in #ui-container above it, so the
    bar keeps the whole width of the screen.
-->
<div class="flex size-full">
    <div class="relative min-w-0 flex-1">
        <RoomStageHost />
    </div>

    {#if windows.isVisible('wired')}
        <DockRail id="wired" title={i18n.t('wired.title', 'Wired')}>
            {#await loadDockedFeature('wired') then View}
                <View />
            {/await}
        </DockRail>
    {/if}
</div>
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
    <ToolbarView />
    <GameDataBanner />
    <ReconnectOverlay />
    <!-- dev-only, self-gated on config renderer.debug.gpuStats -->
    <GpuStatsOverlay />
</div>
