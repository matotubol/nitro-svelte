<script lang="ts">
    import { socket } from '#base/runtime/net/socket.svelte';

    // Covers the (still-mounted) game UI while the socket is between
    // sessions — the world stays visible underneath, state resets only when
    // the new session authenticates.
</script>

{#if socket.isReconnecting || socket.isDisconnected}
    <div
        class="pointer-events-auto absolute inset-0 z-[10000] flex flex-col items-center justify-center gap-3 bg-black/70 text-white"
    >
        {#if socket.isReconnecting}
            <div class="animate-pulse">
                Reconnecting… (attempt {socket.reconnectAttempt})
            </div>
        {:else}
            <div class="text-red-400">{socket.closeReason ?? 'Connection lost'}</div>
            {#if socket.isDisplaced}
                <!-- the second login took the session (and rotated away this tab's
                     token), so a retry here can only fail — a fresh login takes it back -->
                <div class="text-sm text-neutral-300">
                    Refresh the page to take the session back here.
                </div>
            {:else}
                <button
                    type="button"
                    class="cursor-pointer rounded bg-neutral-700 px-4 py-1.5 text-sm hover:bg-neutral-600"
                    onclick={() => socket.retryNow()}
                >
                    Try again
                </button>
            {/if}
        {/if}
    </div>
{/if}
