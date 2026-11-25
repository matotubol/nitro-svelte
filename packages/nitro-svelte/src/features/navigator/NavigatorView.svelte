<script lang="ts">
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { windows } from '#base/runtime/windows/windows.state.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import Border from '#base/ui/surfaces/Border.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import NavigatorAction from './components/NavigatorAction.svelte';
    import NavigatorQuickLinks from './components/NavigatorQuickLinks.svelte';
    import NavigatorResults from './components/NavigatorResults.svelte';
    import NavigatorRoomCreator from './components/NavigatorRoomCreator.svelte';
    import NavigatorRoomInfo from './components/NavigatorRoomInfo.svelte';
    import NavigatorSearchBar from './components/NavigatorSearchBar.svelte';
    import { registerNavigatorWindowHandlers } from './handlers/register.svelte';
    import { navigatorLayout } from './layouts/navigatorLayout';
    import { navigator } from './navigator.state.svelte';
    import {
        NAVIGATOR_FALLBACK_SEARCH_CODES,
        isNavigatorPromoteView,
        navigatorSearchCodeFallback,
    } from './navigatorSearchCode';
    import { NAVIGATOR_SKIN } from './navigatorSkin';

    registerNavigatorWindowHandlers();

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

    const { content, frame, links, margins, regions, tab } = navigatorLayout;
    // NavigatorView.arrange shifts the tabs by half the pane width plus the 7px gap.
    const collapsedRightX = 7;
    const paneShift = regions.rightPane.x - regions.leftPane.x;
    const panelWidth = $derived(
        navigatorLayout.width - (navigator.isLeftPaneHidden ? paneShift : 0),
    );
    const tabsX = $derived(
        navigator.isLeftPaneHidden
            ? Math.trunc(regions.tabs.x - (paneShift + collapsedRightX) / 2)
            : regions.tabs.x,
    );
    const title = $derived(i18n.t('navigator.title', 'Navigator'));
    let panelHeight = $state<number>(navigatorLayout.height);
</script>

<FloatingPanel
    id="navigator"
    clipContent={false}
    variant={frame.skin}
    frameTint={frame.tint}
    contentHorizontalInset={margins.left}
    contentTopInset={margins.top}
    contentBottomInset={margins.bottom}
    skins={{ tabButton: tab.skin, button: 1 }}
    width={panelWidth}
    height={panelHeight}
    resizable
    resizeDirection="y"
    minWidth={panelWidth}
    minHeight={frame.minHeight}
    onresize={(_, height) => (panelHeight = height)}
    {title}
    initialX={140}
    initialY={80}
>
    <div class="relative h-full min-h-0 {NAVIGATOR_SKIN.text}">
        <div
            class="pointer-events-none"
            style={regionStyle(content, {
                ...regions.background,
                // Keep the frame's one-pixel outline outside the fill.
                x: regions.whiteBackground.x,
                width: regions.whiteBackground.width,
                horizontal: 'stretch',
                vertical: 'stretch',
            })}
        >
            <Border
                variant={regions.background.skin}
                tint={regions.background.tint}
                class="size-full"
            />
        </div>
        <div
            style={regionStyle(content, {
                ...regions.whiteBackground,
                horizontal: 'stretch',
            })}
            style:background-color={regions.whiteBackground.color}
        ></div>
        <div
            class="pointer-events-none"
            style={regionStyle(content, {
                ...regions.tabDivider,
                width: Math.min(
                    regions.tabDivider.width,
                    regions.whiteBackground.width,
                ),
                horizontal: 'stretch',
            })}
            style:background-color={NAVIGATOR_SKIN.tabDivider}
        ></div>
        <div
            class="navigator-tabs overflow-hidden"
            style={regionStyle(content, { ...regions.tabs, x: tabsX })}
        >
            <TabStrip
                {tabs}
                inset={0}
                gap={0}
                itemWidth={tab.width}
                itemHeight={tab.height}
                selected={navigator.searchCode}
                label={title}
                onselect={(code: string) => navigator.searchTopLevel(code)}
            >
                {#snippet tabLabel(item)}
                    <FlashLabel
                        text={item.label}
                        textStyle="u_regular"
                        onloadfont={loadFlashFont}
                        center
                        truncate
                    />
                {/snippet}
            </TabStrip>
        </div>
        <button
            type="button"
            class="cursor-pointer border-0 bg-transparent"
            style={regionStyle(content, links.toggle)}
            title={i18n.t(
                'navigator.tooltip.left.show.hide',
                'Show or hide quick links',
            )}
            aria-expanded={!navigator.isLeftPaneHidden}
            onclick={() => navigator.setLeftPaneHidden(!navigator.isLeftPaneHidden)}
        >
            <span
                class="grid place-items-center"
                style={regionStyle(links.toggle, links.toggle.image)}
            >
                <img class="pixel-art max-w-none" src={links.toggle.image.src} alt="" />
            </span>
        </button>
        {#if !navigator.isLeftPaneHidden}
            <div
                style={regionStyle(content, {
                    ...regions.leftPane,
                    vertical: 'stretch',
                })}
            >
                <NavigatorQuickLinks />
            </div>
        {/if}
        <div
            style={regionStyle(content, {
                ...regions.rightPane,
                x: navigator.isLeftPaneHidden ? collapsedRightX : regions.rightPane.x,
                vertical: 'stretch',
            })}
        >
            <div style={regionStyle(regions.rightPane, regions.search)}>
                <NavigatorSearchBar />
            </div>
            <div
                style={regionStyle(regions.rightPane, {
                    ...regions.results,
                    vertical: 'stretch',
                })}
            >
                <NavigatorResults />
            </div>
            <NavigatorAction
                action="create"
                label={i18n.t('navigator.create.room', 'Create a room')}
                title={i18n.t('navigator.tooltip.create.room', 'Create a room')}
                onclick={() => navigator.openCreator()}
            />
            {#if isNavigatorPromoteView(navigator.searchCode)}
                <NavigatorAction
                    action="promote"
                    label={i18n.t('navigator.promote.room', 'Promote a room')}
                    title={i18n.t('navigator.tooltip.promote.room', 'Promote a room')}
                    onclick={() => windows.show('catalog')}
                />
            {:else}
                <NavigatorAction
                    action="random"
                    label={i18n.t('navigator.random.room', 'Take me somewhere')}
                    title={i18n.t('navigator.tooltip.random.room', 'Take me somewhere')}
                    onclick={() => navigator.goToRandomRoom()}
                />
            {/if}
        </div>
    </div>
</FloatingPanel>

<!-- The room info can extend past the frame. -->
<NavigatorRoomInfo />

{#if navigator.isCreatorOpen}
    <NavigatorRoomCreator />
{/if}

<style>
    .navigator-tabs :global([role='tab']) {
        font-weight: normal;
    }
</style>
