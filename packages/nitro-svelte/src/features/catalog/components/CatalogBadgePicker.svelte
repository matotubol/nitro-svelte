<script lang="ts">
    import {
        loadOwnedBadges,
        ownedBadgeLoadState,
        retryOwnedBadges,
        badgeName,
        badgeDescription,
    } from '#base/features/inventory/api';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import BadgeImage from '#base/ui/avatar/BadgeImage.svelte';
    import SearchInput from '#base/ui/controls/SearchInput.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import Border from '#base/ui/surfaces/Border.svelte';
    import CatalogText from './CatalogText.svelte';

    let {
        badgeCodes,
        selection = $bindable(''),
    }: { badgeCodes: readonly string[]; selection?: string } = $props();
    let query = $state('');
    let viewport = $state<HTMLDivElement>();
    let width = $state(0);
    let height = $state(0);
    let top = $state(0);
    const status = $derived(ownedBadgeLoadState());
    const matches = $derived.by(() => {
        const term = query.trim().toLowerCase();
        return term
            ? badgeCodes.filter(code =>
                  [code, badgeName(code), badgeDescription(code)].some(text =>
                      text.toLowerCase().includes(term),
                  ),
              )
            : badgeCodes;
    });

    // badgeGridItem.xml is 44 x 44; badgeGrid spaces the cells one pixel apart.
    const stride = 45;
    const columns = $derived(Math.max(1, Math.floor((width + 1) / stride)));
    const rows = $derived(Math.ceil(matches.length / columns));
    const first = $derived(
        Math.max(0, Math.min(rows - 1, Math.floor(top / stride)) - 1),
    );
    const end = $derived(Math.min(rows, first + Math.ceil(height / stride) + 3));

    function search(value: string) {
        query = value;
        if (selection && !matches.includes(selection)) selection = '';
        if (viewport) viewport.scrollTop = 0;
        top = 0;
    }
    $effect(() => loadOwnedBadges());
</script>

<div class="flex h-full flex-col">
    <div class="h-[26px] shrink-0">
        <SearchInput
            variant={105}
            bind:value={query}
            maxlength={40}
            clearOnEscape
            showEmptyIcon={false}
            placeholder={i18n.t('generic.search', 'Search')}
            oninput={search}
        />
    </div>
    <div class="mt-1 min-h-0 flex-1" bind:clientHeight={height}>
        <ScrollArea
            variant={3}
            class="h-full"
            bind:ref={viewport}
            onscroll={event => (top = event.currentTarget.scrollTop)}
        >
            {#if matches.length}
                <div
                    class="relative"
                    bind:clientWidth={width}
                    style:height={rows * stride - 1 + 'px'}
                >
                    <div
                        class="absolute left-0 grid gap-px"
                        style:top={first * stride + 'px'}
                        style:grid-template-columns={'repeat(' + columns + ',44px)'}
                    >
                        {#each matches.slice(first * columns, end * columns) as code (code)}
                            <button
                                type="button"
                                class="size-11 cursor-pointer"
                                aria-label={badgeName(code)}
                                title={badgeDescription(code) || badgeName(code)}
                                aria-pressed={selection === code}
                                onclick={() => (selection = code)}
                            >
                                <Border
                                    variant={selection === code ? 0 : 2}
                                    class="grid size-full place-items-center"
                                >
                                    <BadgeImage {code} size={40} />
                                </Border>
                            </button>
                        {/each}
                    </div>
                </div>
            {:else if status === 'timeout'}
                <button type="button" class="p-1 underline" onclick={retryOwnedBadges}
                    >{i18n.t('generic.retry', 'Retry loading badges')}</button
                >
            {:else}
                <p class="p-1" role="status">
                    <CatalogText
                        text={status === 'loading'
                            ? i18n.t('generic.loading', 'Loading…')
                            : query
                              ? i18n.t(
                                    'catalog.badges.no_matches',
                                    'No matching badges.',
                                )
                              : i18n.t(
                                    'catalog.badges.empty',
                                    'You have no badges available to display.',
                                )}
                        wrap={15}
                    />
                </p>
            {/if}
        </ScrollArea>
    </div>
</div>
