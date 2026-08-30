<script lang="ts">
    import { NitroLogger } from '@nitrodevco/nitro-api';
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

    /*
     * Rolling sample log behind the copy button: the soak reads this overlay
     * hourly, and a baseline should never have to be transcribed by hand.
     * Bounded at its declaration (leak rule 4) — 3600 samples is one hour at the
     * 1 Hz poll. A plain array, not $state: the poll effect must not read what it
     * writes (leak rule 3), so only the count crosses into the UI.
     */
    const HISTORY_LIMIT = 3600;
    const history: GpuStats[] = [];

    let sampleCount = $state(0);
    let copyNote = $state('');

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

            history.push(next);

            if (history.length > HISTORY_LIMIT) history.shift();

            sampleCount = history.length;
        };

        poll();
        timers.interval(poll, 1000);

        return () => timers.disposeAll();
    });

    const toCsv = (): string =>
        [
            'sample,submits,composes,batchBG,batchEv,batchCol,batchGrave,' +
                'gpuHash,gpuPruned,managedSources,sourceTombstones,leases,' +
                'arenaBytes,atlasPages,atlasLive,atlasFree,atlasSpills,' +
                'atlasBytes,errors',
            ...history.map((sample, index) =>
                [
                    index,
                    sample.submits,
                    sample.composes,
                    sample.batchBindGroups.size,
                    sample.batchBindGroups.evictions,
                    sample.batchBindGroups.collisions,
                    sample.batchBindGroups.graveyard,
                    sample.gpuBindGroupHash.size,
                    sample.gpuBindGroupHash.pruned,
                    sample.managedSources,
                    sample.sourceTombstones,
                    sample.leases,
                    sample.arenaBytes,
                    sample.atlas.pages,
                    sample.atlas.slotsLive,
                    sample.atlas.slotsFree,
                    sample.atlas.spills,
                    sample.atlas.bytes,
                    sample.errorCount,
                ].join(','),
            ),
        ].join('\n');

    const copyCsv = (): void => {
        const csv = toCsv();

        // the clipboard refuses on an insecure origin or an unfocused document,
        // and the samples still need a way out — the logger takes them. Ending
        // the chain in .catch keeps this a plain void handler.
        navigator.clipboard
            .writeText(csv)
            .then(() => {
                copyNote = 'copied';
            })
            .catch(() => {
                NitroLogger.warn('clipboard refused — gpu stats csv:', csv);
                copyNote = 'in log';
            });
    };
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
        <div>
            managedSources {stats.managedSources} tomb
            {stats.sourceTombstones}
        </div>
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
        <button
            type="button"
            class="pointer-events-auto mt-1 w-full cursor-pointer border border-green-400/40 px-1 text-left hover:bg-green-400/10"
            onclick={copyCsv}
        >
            copy csv ({sampleCount}) {copyNote}
        </button>
    </div>
{/if}
