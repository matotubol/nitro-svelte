<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import FloatingPanel from '#base/ui/FloatingPanel.svelte';
    import TabStrip from '#base/ui/TabStrip.svelte';

    import NavigatorQuickLinks from './components/NavigatorQuickLinks.svelte';
    import NavigatorResults from './components/NavigatorResults.svelte';
    import NavigatorRoomCreator from './components/NavigatorRoomCreator.svelte';
    import NavigatorRoomInfo from './components/NavigatorRoomInfo.svelte';
    import NavigatorRoomSettings from './components/NavigatorRoomSettings.svelte';
    import NavigatorSearchBar from './components/NavigatorSearchBar.svelte';
    import { navigator } from './navigator.state.svelte';
    import { navigatorRoomSettingsHandler } from './navigatorRoomSettings.handler.svelte';
    import { navigatorSearchHandler } from './navigatorSearch.handler.svelte';
    import {
        NAVIGATOR_FALLBACK_SEARCH_CODES,
        isNavigatorPromoteView,
        navigatorSearchCodeFallback,
    } from './navigatorSearchCode';

    // Window-lifetime bridges; the session-lifetime ones are in background.svelte.ts.
    navigatorSearchHandler();
    navigatorRoomSettingsHandler();

    const searchCodes = $derived(
        navigator.topLevelContexts.length
            ? navigator.topLevelContexts.map(context => context.searchCode)
            : NAVIGATOR_FALLBACK_SEARCH_CODES,
    );

    const tabs = $derived(
        searchCodes.map(code => ({
            id: code,
            label: i18n.t(
                `navigator.toplevelview.${code}`,
                navigatorSearchCodeFallback(code),
            ),
        })),
    );

    /*
     * The first open has no results yet: the tab strip is loaded at login but nothing
     * runs a search until somebody asks for one. Reopening the window keeps whatever was
     * last found, because the state singleton outlives the mount.
     */
    $effect(() => {
        if (navigator.hasSearched || navigator.isSearching) return;

        navigator.searchTopLevel(navigator.searchCode);
    });
</script>

<FloatingPanel
    id="navigator"
    title={i18n.t('navigator.title', 'Navigator')}
    initialX={140}
    initialY={80}
>
    <div class="navigator">
        <TabStrip
            {tabs}
            selected={navigator.searchCode}
            label={i18n.t('navigator.title', 'Navigator')}
            onselect={(code: string) => navigator.searchTopLevel(code)}
        />

        <div class="body">
            {#if navigator.isLeftPaneHidden}
                <button
                    type="button"
                    class="show-left"
                    title={i18n.t('navigator.tooltip.left.show.hide', 'Show quick links')}
                    onclick={() => navigator.setLeftPaneHidden(false)}
                >
                    <span class="habbo-icon icon-search_save"></span>
                </button>
            {:else}
                <NavigatorQuickLinks />
            {/if}

            <div class="right">
                <NavigatorSearchBar />
                <NavigatorResults />

                <div class="actions">
                    <button
                        type="button"
                        class="nitro-button"
                        title={i18n.t('navigator.tooltip.create.room', 'Create a room')}
                        onclick={() => navigator.openCreator()}
                    >
                        {i18n.t('navigator.create.room', 'Create a room')}
                    </button>

                    <!-- `onSearchResults` shows exactly one of these two, never both -->
                    {#if isNavigatorPromoteView(navigator.searchCode)}
                        <button
                            type="button"
                            class="nitro-button"
                            title={i18n.t('navigator.tooltip.promote.room', 'Promote a room')}
                            onclick={() => windows.show('catalog')}
                        >
                            {i18n.t('navigator.promote.room', 'Promote a room')}
                        </button>
                    {:else}
                        <button
                            type="button"
                            class="nitro-button"
                            title={i18n.t('navigator.tooltip.random.room', 'Take me somewhere')}
                            onclick={() => navigator.goToRandomRoom()}
                        >
                            {i18n.t('navigator.random.room', 'Take me somewhere')}
                        </button>
                    {/if}
                </div>
            </div>
        </div>
    </div>
</FloatingPanel>

<!-- Siblings of the panel, not children: the bubble hangs off the window's right edge
     and the dialogs cover it, so neither can live inside its clipped content box. -->
<NavigatorRoomInfo />

{#if navigator.isCreatorOpen}
    <NavigatorRoomCreator />
{/if}

{#if navigator.roomSettings}
    <!-- re-keyed per room so a form for another room never inherits half-edited state -->
    {#key navigator.roomSettings.roomId}
        <NavigatorRoomSettings settings={navigator.roomSettings} />
    {/key}
{/if}

<style>
    .navigator {
        display: flex;
        width: var(--spacing-nav-w);
        height: var(--spacing-nav-h);
        flex-direction: column;
        gap: 4px;
    }

    .body {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        border: 1px solid rgb(0 0 0 / 0.35);
        border-radius: 3px;
        background: rgb(0 0 0 / 0.2);
        overflow: hidden;
    }

    .show-left {
        display: flex;
        flex: 0 0 auto;
        align-items: flex-start;
        padding: 5px 4px;
        border: 0;
        border-right: 1px solid rgb(0 0 0 / 0.35);
        background: rgb(251 168 0 / 0.85);
        cursor: pointer;
    }

    .right {
        display: flex;
        min-width: 0;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 4px;
        padding: 4px;
    }

    .actions {
        display: flex;
        flex: 0 0 auto;
        gap: 4px;
    }

    .actions .nitro-button {
        flex: 1 1 0;
    }
</style>
