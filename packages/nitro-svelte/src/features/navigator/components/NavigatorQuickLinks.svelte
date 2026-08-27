<script lang="ts">
    import type { INavigatorQuickLink } from '@nitrodevco/nitro-api';

    import { i18n } from '#base/core/i18n.state.svelte';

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

<aside class="quick-links">
    <button
        type="button"
        class="header"
        title={i18n.t('navigator.tooltip.left.show.hide', 'Hide')}
        onclick={() => navigator.setLeftPaneHidden(true)}
    >
        <span class="habbo-icon icon-search_save"></span>
        <span class="title">{i18n.t('navigator.quick.links.title', 'Quick links')}</span>
    </button>

    <div class="list">
        {#each navigator.savedSearches as quickLink (quickLink.id)}
            <div class="link">
                <button
                    type="button"
                    class="open"
                    title={captionOf(quickLink)}
                    onclick={() => navigator.search(quickLink.searchCode, quickLink.filter)}
                >
                    {captionOf(quickLink)}
                </button>
                <button
                    type="button"
                    class="remove"
                    aria-label={i18n.t('navigator.tooltip.remove.saved.search', 'Remove')}
                    onclick={event => remove(event, quickLink.id)}
                >
                    <span class="habbo-icon icon-nav-quicklink-remove"></span>
                </button>
            </div>
        {/each}
    </div>
</aside>

<style>
    .quick-links {
        display: flex;
        width: 118px;
        flex: 0 0 auto;
        flex-direction: column;
        border-right: 1px solid rgb(0 0 0 / 0.35);
    }

    .header {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 4px;
        padding: 3px 4px;
        border: 0;
        border-bottom: 1px solid rgb(0 0 0 / 0.35);
        background: #fba800;
        color: #000000;
        cursor: pointer;
        font-size: 10px;
        font-weight: 700;
        text-align: left;
    }

    .title {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .list {
        min-height: 0;
        flex: 1 1 auto;
        overflow-y: auto;
    }

    .link {
        display: flex;
        align-items: center;
        gap: 2px;
        padding: 0 2px;
    }

    .link:hover {
        background: rgb(255 255 255 / 0.12);
    }

    .open {
        min-width: 0;
        flex: 1 1 auto;
        padding: 3px 2px;
        border: 0;
        background: transparent;
        color: rgb(255 255 255 / 0.85);
        cursor: pointer;
        font-size: 11px;
        overflow: hidden;
        text-align: left;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .remove {
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        padding: 0 2px;
        border: 0;
        background: transparent;
        cursor: pointer;
        opacity: 0.5;
    }

    .remove:hover {
        opacity: 1;
    }
</style>
