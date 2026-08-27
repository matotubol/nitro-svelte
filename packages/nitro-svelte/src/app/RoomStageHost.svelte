<script lang="ts">
    import { GetNitroStage } from '@nitrodevco/nitro-renderer';

    import { RoomMoverIcon } from '#base/features/room';

    // NitroStage owns the single canvas; we only give it a host element.
    // attach/detach are strictly paired via effect teardown.
    let host = $state<HTMLDivElement>();

    $effect(() => {
        if (!host) return;

        GetNitroStage().attach(host);

        return () => GetNitroStage().detach();
    });
</script>

<div class="relative size-full">
    <div bind:this={host} class="absolute top-0 left-0 size-full"></div>
    <!-- room-anchored overlays: positioned against the canvas, not the window stack -->
    <RoomMoverIcon />
</div>
