<script lang="ts">
    import type { INavigatorQuickLink } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';
    import Border from '#base/ui/Border.svelte';
    import ScrollArea from '#base/ui/ScrollArea.svelte';

    import { navigator } from '../navigator.state.svelte';
    import { NAVIGATOR_CATEGORY_PREFIX } from '../navigatorSearchCode';

    /*
     * `QuickLinksView` — the saved searches column down the left of the window. Saving a
     * search bookmarks the code plus the filter that produced the list, so reopening it
     * reruns exactly that search.
     */

    /*
     * `setQuickLinks` names a saved search after its code, drops the category prefix when
     * there is one, and appends the filter it was saved with.
     */
    const captionOf = (quickLink: INavigatorQuickLink): string => {
        const name = quickLink.searchCode.startsWith(NAVIGATOR_CATEGORY_PREFIX)
            ? quickLink.searchCode.slice(NAVIGATOR_CATEGORY_PREFIX.length)
            : i18n.t(
                  `navigator.searchcode.title.${quickLink.searchCode}`,
                  quickLink.searchCode,
              );

        return quickLink.filter.length ? `${name} - ${quickLink.filter}` : name;
    };

    const remove = (event: MouseEvent, searchId: number) => {
        event.stopPropagation();

        navigator.deleteSearch(searchId);
    };
</script>

<Border variant={2} class="relative h-full overflow-hidden">
    <div class="absolute top-0 left-0 h-[21px] w-full overflow-hidden">
    <Border variant={2} tint="#ffa500" class="h-[27px] w-full">
        <button
            type="button"
            class="relative block h-[21px] w-full cursor-pointer border-0 bg-transparent p-0 text-left text-[12px] font-bold text-white"
            title={i18n.t('navigator.tooltip.left.show.hide', 'Hide')}
            onclick={() => navigator.setLeftPaneHidden(true)}
        >
            <img src="/assets/images/layouts/newnavigator_button_quicklink_add.png" class="pixel-art absolute top-[3px] left-[3px]" alt="" />
            <span class="absolute top-0.5 right-0 left-5 h-[17px] truncate leading-[17px]">{i18n.t('navigator.quick.links.title', 'Quick links')}</span>
        </button>
    </Border>
    </div>
    <ScrollArea variant={100} class="absolute top-[25px] right-0 bottom-1 left-[5px]">
        <div class="flex flex-col gap-0.5">
            {#each navigator.savedSearches as quickLink (quickLink.id)}
                <div class="group relative h-[17px] shrink-0">
                    <button
                        type="button"
                        class="block h-full w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12px] leading-[17px] text-black group-hover:pr-6 group-focus-within:pr-6"
                        title={captionOf(quickLink)}
                        onclick={() => navigator.search(quickLink.searchCode, quickLink.filter)}
                    >{captionOf(quickLink)}</button>
                    <button
                        type="button"
                        class="absolute top-px right-[5px] grid size-4 cursor-pointer place-items-center rounded-[3px] border border-black bg-white p-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                        aria-label={i18n.t('navigator.tooltip.remove.saved.search', 'Remove')}
                        onclick={event => remove(event, quickLink.id)}
                    >
                        <img src="/assets/images/layouts/newnavigator_icon_ql_remove.png" class="pixel-art size-2.5" alt="" />
                    </button>
                </div>
            {/each}
        </div>
    </ScrollArea>
</Border>

