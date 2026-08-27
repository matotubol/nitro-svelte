<script lang="ts">
    import type { BootPhase } from '#base/core/boot/boot.svelte';
    import { boot } from '#base/core/boot/boot.svelte';
    import { socket } from '#base/core/net/socket.svelte';
    import { room } from '#base/core/room/room.state.svelte';

    // Minimal for now — the branded loading screen replaces this once its assets land.
    const labels: Record<BootPhase, string> = {
        idle: 'Preparing…',
        config: 'Loading configuration…',
        engine: 'Starting engine…',
        connecting: 'Connecting…',
        failed: 'Failed to start',
    };
</script>

<div
    class="flex size-full flex-col items-center justify-center gap-2 bg-black text-white"
>
    {#if boot.phase === 'failed'}
        <div class="text-red-400">{labels.failed}: {boot.error}</div>
    {:else if socket.isDisconnected}
        <div class="text-red-400">Connection failed</div>
        <button
            type="button"
            class="cursor-pointer rounded bg-neutral-700 px-4 py-1.5 text-sm hover:bg-neutral-600"
            onclick={() => socket.retryNow()}
        >
            Try again
        </button>
    {:else if room.initialEntryPending && room.phase === 'failed'}
        <div class="text-red-400">Failed to load the room</div>
        <button
            type="button"
            class="cursor-pointer rounded bg-neutral-700 px-4 py-1.5 text-sm hover:bg-neutral-600"
            onclick={() => room.leave()}
        >
            Continue
        </button>
    {:else if socket.hasEverAuthenticated}
        <!-- the boot forward is still landing (App holds the screen for it) -->
        <div class="animate-pulse">Loading…</div>
    {:else}
        <div class="animate-pulse">{labels[boot.phase]}</div>
    {/if}
</div>
