<script lang="ts">
    import { boot } from '#base/runtime/boot/boot.svelte';

    // Surfaces game-data streams that exhausted their retries (see BootController).
    // Without this a failed figuremap or furnidata download is invisible: avatars
    // stay ghosts and furniture stays queued, with nothing telling the player why.
</script>

{#if boot.dataErrors.length}
    <div
        class="pointer-events-auto absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded bg-red-950/90 px-3 py-1.5 text-sm text-white"
    >
        <span>Failed to load: {boot.dataErrors.join(', ')}</span>
        <button
            type="button"
            class="cursor-pointer rounded bg-neutral-700 px-3 py-1 hover:bg-neutral-600"
            onclick={() => boot.retryFailedStreams()}
        >
            Retry
        </button>
    </div>
{/if}
