<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';
    import { onMount } from 'svelte';
    import { on } from 'svelte/events';

    import { bindUiImageRendering } from '#base/app/bindUiImageRendering.svelte';
    import { boot } from '#base/runtime/boot/boot.svelte';
    import { room } from '#base/features/room/api';
    import { socket } from '#base/runtime/net/socket.svelte';

    import LoadingScreen from '#base/app/LoadingScreen.svelte';
    import MainView from '#base/app/MainView.svelte';

    bindUiImageRendering();

    onMount(() => {
        boot.start(() => room.armInitialEntry()).catch(err =>
            NitroLogger.error('Boot failed', err),
        );
    });

    /*
     * The page's goodbye: pagehide closes the socket with a clean 1000 so the
     * server tears the session down immediately (a reload otherwise leaves it
     * to be discovered by missed pings); a bfcache restore revives it. Tab
     * return probes liveness at once, so a socket that died while hidden is
     * caught in seconds, not never. Rule 3: the effect returns every release.
     */
    $effect(() => {
        const offHide = on(window, 'pagehide', () => socket.shutdown());
        const offShow = on(window, 'pageshow', (event: PageTransitionEvent) => {
            if (event.persisted) socket.retryNow();
        });
        const offVisible = on(document, 'visibilitychange', () => {
            if (document.visibilityState === 'visible') socket.probeLiveness();
        });

        return () => {
            offHide();
            offShow();
            offVisible();
        };
    });

    /*
     * Refresh into a room (?room=): the shell must mount — its handlers drive the
     * auto-entry — but the loading screen keeps covering it until the room's floor
     * plan is parsed and the avatar structure has settled, so the first paint is a
     * finished room. Navigator entries never arm this.
     */
    const holdForInitialRoom = $derived(
        room.initialEntryPending &&
            (!boot.isAvatarSettled ||
                room.phase === 'entering' ||
                room.phase === 'loading' ||
                room.phase === 'failed'),
    );
</script>

{#if boot.isReady}
    <svelte:boundary onerror={error => NitroLogger.error('Client crashed', error)}>
        <MainView />

        {#snippet failed(error: unknown, reset: () => void)}
            <div
                class="flex size-full flex-col items-center justify-center gap-2 bg-black text-white"
            >
                <div class="text-red-400">The client stopped running</div>
                <div class="max-w-md text-center text-xs break-all text-white/50">
                    {String(error)}
                </div>
                <button
                    type="button"
                    class="cursor-pointer rounded bg-neutral-700 px-4 py-1.5 text-sm hover:bg-neutral-600"
                    onclick={reset}
                >
                    Try again
                </button>
            </div>
        {/snippet}
    </svelte:boundary>
{/if}

{#if !boot.isReady || holdForInitialRoom}
    <div class="absolute inset-0 z-[10001]">
        <LoadingScreen />
    </div>
{/if}
