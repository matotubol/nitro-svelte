<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { TimerBag } from '#base/lib/TimerBag';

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

<div class="results">
    <div class="scroll">
        {#each navigator.blocks as block, index (`${block.searchCode}-${index}`)}
            <NavigatorResultBlock {block} />
        {/each}

        {#if navigator.hasSearched && !navigator.blocks.length}
            <p class="empty">
                {i18n.t('navigator.search.returned.no.results', 'No rooms found')}
            </p>
        {/if}
    </div>

    {#if navigator.isSearching}
        <!-- `search_waiting_for_results_mask`: the previous list stays readable underneath -->
        <div class="mask"></div>
    {/if}
</div>

<style>
    .results {
        position: relative;
        min-height: 0;
        flex: 1 1 auto;
    }

    .scroll {
        display: flex;
        height: 100%;
        flex-direction: column;
        gap: 2px;
        overflow-y: auto;
        padding-right: 2px;
    }

    .empty {
        margin: 0;
        padding: 16px 4px;
        color: rgb(255 255 255 / 0.5);
        font-size: 11px;
        text-align: center;
    }

    .mask {
        position: absolute;
        inset: 0;
        background: rgb(0 0 0 / 0.35);
        cursor: progress;
    }
</style>
