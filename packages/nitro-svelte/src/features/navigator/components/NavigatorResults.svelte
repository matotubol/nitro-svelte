<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { TimerBag } from '#base/lib/TimerBag';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';

    import { navigatorLayout } from '../layouts/navigatorLayout';
    import { navigator } from '../navigator.state.svelte';
    import NavigatorResultBlock from './NavigatorResultBlock.svelte';

    /** `NavigatorView` gives a search four seconds before it stops waiting. */
    const SEARCH_TIMEOUT_MS = 4000;

    const timers = new TimerBag();

    // Clear the results' busy state if the server never replies.
    $effect(() => {
        if (!navigator.isSearching) return;

        const id = timers.timeout(() => navigator.stopSearching(), SEARCH_TIMEOUT_MS);

        return () => timers.clearTimeout(id);
    });
</script>

<div class="h-full min-h-0" aria-busy={navigator.isSearching}>
    <ScrollArea
        variant={navigatorLayout.results.skin}
        class="flex h-full flex-col overflow-y-scroll pr-0.5"
        style="gap: {navigatorLayout.results.spacing}px"
    >
        {#each navigator.blocks as block, index (`${block.searchCode}-${index}`)}
            <NavigatorResultBlock {block} />
        {/each}

        {#if navigator.hasSearched && !navigator.blocks.length}
            <p class="text-style-u-headline-medium pl-[51px]" role="status">
                <FlashLabel
                    text={i18n.t(
                        'navigator.search.returned.no.results',
                        'No rooms found',
                    )}
                    textStyle="u_headline_medium"
                    onloadfont={loadFlashFont}
                    wrap={20}
                />
            </p>
        {/if}
    </ScrollArea>
</div>
