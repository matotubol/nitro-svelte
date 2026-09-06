<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import FloatingPanel from '#base/ui/FloatingPanel.svelte';
    import { regionStyle } from '#base/theme/layouts/layout';
    import { navigatorLayout } from './layouts/navigatorLayout';
    import TabStrip from '#base/ui/TabStrip.svelte';

    import NavigatorAction from './components/NavigatorAction.svelte';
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
    const rects = navigatorLayout.regions;
    // NavigatorView.setLeftPaneVisibility: 159 - 6 + 7 = 160; window shrinks by 153.
    const paneShift = rects.right_pane.x - rects.left_pane.x;
    const panelWidth = $derived(navigatorLayout.width - (navigator.isLeftPaneHidden ? paneShift : 0));
    const contentSize = { width: 572, height: 589 };
</script>

<FloatingPanel
    id="navigator"
    clipContent={false}
    variant={3}
    contentHorizontalInset={navigatorLayout.margins.left}
    contentTopInset={navigatorLayout.margins.top}
    contentBottomInset={navigatorLayout.margins.bottom}
    skins={{ tabButton: 3, button: 1 }}
    width={panelWidth}
    height={navigatorLayout.height}
    resizable
    resizeDirection="y"
    minWidth={panelWidth}
    minHeight={500}
    title={i18n.t('navigator.title', 'Navigator')}
    initialX={140}
    initialY={80}
>
    <div class="relative h-full min-h-0 text-[#333]">
        <div class="absolute -top-[5px] -right-0.5 -left-0.5 h-[33px] bg-white"></div>
        <div style={regionStyle(contentSize, {...rects.top_view_select_tab_context, x: navigator.isLeftPaneHidden ? 35 : rects.top_view_select_tab_context.x, width: navigator.isLeftPaneHidden ? panelWidth - 41 : rects.top_view_select_tab_context.width})}>
            <TabStrip {tabs} inset={8} gap={0} itemWidth={88} selected={navigator.searchCode} label={i18n.t('navigator.title', 'Navigator')} onselect={(code: string) => navigator.searchTopLevel(code)} />
        </div>
        <button type="button" class="absolute flex cursor-pointer items-center justify-center border-0 bg-transparent" style={regionStyle(contentSize, rects.temp_back)} title={i18n.t('navigator.tooltip.left.show.hide', 'Show or hide quick links')} aria-expanded={!navigator.isLeftPaneHidden} onclick={() => navigator.setLeftPaneHidden(!navigator.isLeftPaneHidden)}>
            <img src="/assets/images/layouts/newnavigator_button_quicklink_add.png" class="pixel-art" alt="" />
        </button>
        {#if !navigator.isLeftPaneHidden}
            <div style={regionStyle(contentSize, {...rects.left_pane, vertical:'stretch'})}><NavigatorQuickLinks /></div>
        {/if}
        <div style={regionStyle(contentSize, {...rects.right_pane, x:navigator.isLeftPaneHidden ? 7 : rects.right_pane.x, vertical:'stretch'})}>
            <div style={regionStyle(rects.right_pane, rects.search_tools)}><NavigatorSearchBar /></div>
            <div style={regionStyle(rects.right_pane, {...rects.block_results, vertical:'stretch'})}><NavigatorResults /></div>
            <div class="absolute right-4 bottom-0 left-0 flex h-[60px] gap-4">
                    <NavigatorAction
                        variant={4}
                        image="/assets/images/layouts/newnavigator_create_room.png"
                        label={i18n.t('navigator.create.room', 'Create a room')}
                        title={i18n.t('navigator.tooltip.create.room', 'Create a room')}
                        onclick={() => navigator.openCreator()}
                    />
                    {#if isNavigatorPromoteView(navigator.searchCode)}
                        <NavigatorAction
                            variant={5}
                            image="/assets/images/layouts/newnavigator_promote_room.png"
                            label={i18n.t('navigator.promote.room', 'Promote a room')}
                            title={i18n.t(
                                'navigator.tooltip.promote.room',
                                'Promote a room',
                            )}
                            onclick={() => windows.show('catalog')}
                        />
                    {:else}
                        <NavigatorAction
                            variant={5}
                            image="/assets/images/layouts/newnavigator_random_room.png"
                            label={i18n.t('navigator.random.room', 'Take me somewhere')}
                            title={i18n.t(
                                'navigator.tooltip.random.room',
                                'Take me somewhere',
                            )}
                            onclick={() => navigator.goToRandomRoom()}
                        />
                    {/if}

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


