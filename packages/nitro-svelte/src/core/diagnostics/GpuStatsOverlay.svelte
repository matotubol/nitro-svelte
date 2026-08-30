<script lang="ts">
    import type { GpuStats } from '@nitrodevco/nitro-renderer';
    import { GetNitroStage } from '@nitrodevco/nitro-renderer';

    import { TimerBag } from '#base/lib/TimerBag';
    import { config } from '../config.state.svelte';

    /*
     * Dev-only GPU observability overlay — the acceptance instrument for the
     * rendering-core soak: every counter here must stay flat after warmup.
     * Gated on the `renderer.debug.gpuStats` config key, read with the same
     * boolean-or-'true' shape as the renderer's own `renderer.debug.hud` gate
     * (a URL param arrives as a string). Polls at 1 Hz — deliberately not a
     * frame callback — and swaps the stats object wholesale ($state.raw).
     */
    const gate = $derived(config.values['renderer.debug.gpuStats']);
    const enabled = $derived(import.meta.env.DEV && (gate === true || gate === 'true'));

    let stats: GpuStats | undefined = $state.raw(undefined);
    let submitRate = $state(0);
    let composeRate = $state(0);

    $effect(() => {
        if (!enabled) return;

        const timers = new TimerBag();
        let previous: GpuStats | undefined;

        const poll = (): void => {
            const next = GetNitroStage().getGpuStats();

            // submits/composes are monotonic; the overlay owns the rate math
            submitRate = previous ? next.submits - previous.submits : 0;
            composeRate = previous ? next.composes - previous.composes : 0;
            previous = next;
            stats = next;
        };

        poll();
        timers.interval(poll, 1000);

        return () => timers.disposeAll();
    });
</script>

{#if enabled && stats}
    <div
        class="pointer-events-none absolute top-1 right-1 z-50 bg-black/70 p-2 font-mono text-[11px] leading-tight text-green-400"
    >
        <div>submits {stats.submits} ({submitRate}/s)</div>
        <div>composes {stats.composes} ({composeRate}/s)</div>
        <div>
            batchBindGroups {stats.batchBindGroups.size} ev
            {stats.batchBindGroups.evictions} col
            {stats.batchBindGroups.collisions} grave
            {stats.batchBindGroups.graveyard}
        </div>
        <div>
            gpuBindGroupHash {stats.gpuBindGroupHash.size} pruned
            {stats.gpuBindGroupHash.pruned}
        </div>
        <div>managedSources {stats.managedSources}</div>
        <div>
            leases {stats.leases} arena
            {(stats.arenaBytes / 1048576).toFixed(1)}MB
        </div>
        <div>
            atlas p{stats.atlas.pages} live
            {stats.atlas.slotsLive} free
            {stats.atlas.slotsFree} spill
            {stats.atlas.spills}
            {(stats.atlas.bytes / 1048576).toFixed(1)}MB
        </div>
        <div>gpu errors {stats.errorCount}</div>
    </div>
{/if}
