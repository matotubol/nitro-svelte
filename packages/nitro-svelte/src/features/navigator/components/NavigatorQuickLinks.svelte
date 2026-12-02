<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import type { INavigatorQuickLink } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import ScrollArea from '#base/ui/controls/ScrollArea.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';

    import { navigatorLayout } from '../layouts/navigatorLayout';
    import { navigator } from '../navigator.state.svelte';
    import {
        NAVIGATOR_CATEGORY_PREFIX,
        navigatorBlockTitleKey,
    } from '../navigatorSearchCode';

    const { links } = navigatorLayout;
    const bounds = navigatorLayout.regions.leftPane;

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
                  navigatorBlockTitleKey(quickLink.searchCode),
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
        <Border variant={links.header.skin} tint={links.header.tint} class="w-full">
            <button
                type="button"
                class="text-style-id-heading-2 relative block w-full cursor-pointer border-0 bg-transparent p-0 text-left"
                style:height="{links.header.height}px"
                title={i18n.t('navigator.tooltip.left.show.hide', 'Hide')}
                onclick={() => navigator.setLeftPaneHidden(true)}
            >
                <img
                    class="pixel-art"
                    style={regionStyle(links.header, links.headerImage)}
                    src={links.headerImage.src}
                    alt=""
                />
                <span
                    class="leading-[17px]"
                    style={regionStyle(links.header, links.headerLabel)}
                >
                    <FlashLabel
                        text={i18n.t('navigator.quick.links.title', 'Quick links')}
                        textStyle="id_heading_2"
                        onloadfont={loadFlashFont}
                        truncate
                    />
                </span>
            </button>
        </Border>
    </div>
    <ScrollArea
        variant={links.list.skin}
        style={regionStyle(bounds, { ...links.list, vertical: 'stretch' })}
    >
        <div class="flex flex-col gap-0.5">
            {#each navigator.savedSearches as quickLink (quickLink.id)}
                <div class="group relative h-[17px] shrink-0">
                    <button
                        type="button"
                        class="block h-full w-full cursor-pointer truncate border-0 bg-transparent p-0 text-left text-[12px] leading-[17px] text-black group-focus-within:pr-6 group-hover:pr-6"
                        title={captionOf(quickLink)}
                        onclick={() =>
                            navigator.search(quickLink.searchCode, quickLink.filter)}
                    >
                        <FlashLabel
                            text={captionOf(quickLink)}
                            textStyle="u_regular"
                            onloadfont={loadFlashFont}
                            truncate
                        />
                    </button>
                    <button
                        type="button"
                        class="absolute top-px right-[5px] grid size-4 cursor-pointer place-items-center rounded-[3px] border border-black bg-white p-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                        aria-label={i18n.t(
                            'navigator.tooltip.remove.saved.search',
                            'Remove',
                        )}
                        onclick={event => remove(event, quickLink.id)}
                    >
                        <img class="pixel-art" src={links.removeImage.src} alt="" />
                    </button>
                </div>
            {/each}
        </div>
    </ScrollArea>
</Border>
