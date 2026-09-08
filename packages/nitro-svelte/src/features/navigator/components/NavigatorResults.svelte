<script lang="ts">
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { TimerBag } from '#base/lib/TimerBag';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';

    import { navigator } from '../navigator.state.svelte';
    import NavigatorResultBlock from './NavigatorResultBlock.svelte';

    /** `NavigatorView` gives a search four seconds before it stops waiting. */
    const SEARCH_TIMEOUT_MS = 4000;

    const timers = new TimerBag();

    /*
     * A search the server never answers must not leave the list masked forever. The
     * effect acquires the timer and returns its release (rule 3); the bag is the owner
     * the leak rule wants (rule 4).
     */
    $effect(() => {
        if (!navigator.isSearching) return;

        const id = timers.timeout(() => navigator.stopSearching(), SEARCH_TIMEOUT_MS);

        return () => timers.clearTimeout(id);
    });
</script>

<div class="relative h-full min-h-0">
    <ScrollArea class="flex h-full flex-col gap-0.5 pr-0.5">
        {#each navigator.blocks as block, index (`${block.searchCode}-${index}`)}
            <NavigatorResultBlock {block} />
        {/each}

        {#if navigator.hasSearched && !navigator.blocks.length}
            <p class="m-0 px-1 py-4 text-center text-[11px] text-[#666]">
                {i18n.t('navigator.search.returned.no.results', 'No rooms found')}
            </p>
        {/if}
    </ScrollArea>

    {#if navigator.isSearching}
        <!-- `search_waiting_for_results_mask`: the previous list stays readable underneath -->
        <div class="absolute inset-0 cursor-progress bg-[#eceae0]/75"></div>
    {/if}
</div>
