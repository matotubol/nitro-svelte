<script lang="ts">
    import { furniData } from '#base/core/furniData.state.svelte';
    import { i18n } from '#base/core/i18n.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { catalogShell } from './layouts/catalogShell';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import SearchInput from '#base/ui/controls/SearchInput.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';

    import { catalog } from './catalog.state.svelte';
    import { catalogBrowseHandler } from './catalogBrowse.handler.svelte';
    import { catalogPurchaseHandler } from './catalogPurchase.handler.svelte';
    import CatalogAlert from './components/CatalogAlert.svelte';
    import CatalogHeader from './components/CatalogHeader.svelte';
    import CatalogNavigation from './components/CatalogNavigation.svelte';
    import CatalogPage from './components/CatalogPage.svelte';
    import CatalogPurchaseConfirm from './components/CatalogPurchaseConfirm.svelte';

    // Window-lifetime bridges: nothing in the catalog matters while it is closed.
    catalogBrowseHandler();
    catalogPurchaseHandler();

    const tabs = $derived(
        catalog.tree?.topLevel
            .filter(node => node.visible)
            .map(node => ({ id: node.key, label: node.title })) ?? [],
    );

    // the box is a control, not the filter: the filter is state, because the grid reads it
    let searchText = $state(catalog.searchText);

    /*
     * The index is fetched on first open and only then. It is gated on furnidata because
     * every offer resolves its sprites against it: a page decoded before that 39 MB
     * stream lands would list nothing, and no packet repeats to correct it.
     */
    $effect(() => {
        if (!furniData.isReady || catalog.tree) return;

        catalog.requestIndex();
    });

    /* Loading a page drops the filter with it, so the box follows the state back down. */
    $effect(() => {
        if (catalog.searchText.length) return;

        searchText = '';
    });

    const selectTab = (key: string) => {
        const node = catalog.tree?.byKey.get(key);

        if (node) catalog.activate(node);
    };
</script>

<FloatingPanel
    id="catalog"
    variant={3}
    edgeToEdge contentBottomInset={catalogShell.margins.bottom}
    skins={{ tabButton: 3, button: 1 }}
    width={catalogShell.width}
    height={catalogShell.height}
    title={i18n.t('catalog.title', 'Shop')}
    initialX={180}
    initialY={60}
>
    <div class="relative h-full min-h-0">
        <div style={regionStyle(catalogShell, catalogShell.regions.tabs)}>
            <TabStrip
                inset={catalogShell.tabSelector.left}

                gap={0}
                {tabs}
                selected={catalog.activeTab?.key}
                label={i18n.t('catalog.title', 'Shop')}
                onselect={selectTab}
            />
        </div>
        <div style={regionStyle(catalogShell, catalogShell.regions.header)}>
            <CatalogHeader />
        </div>
        <div style={regionStyle(catalogShell, catalogShell.regions.search)}>
            <SearchInput
                variant={105}
                bind:value={searchText}
                placeholder={i18n.t('catalog.search', 'Search')}
                onsubmit={() => catalog.setSearchText(searchText)}
                onclear={() => catalog.setSearchText('')}
            />
        </div>
        <div style={regionStyle(catalogShell, catalogShell.regions.navigation)}>
            <CatalogNavigation />
        </div>
        <div class="overflow-hidden" style={regionStyle(catalogShell, catalogShell.regions.page)}>
            <CatalogPage />
        </div>
    </div>
</FloatingPanel>

<!-- Siblings of the panel, not children: both cover the window they were opened from,
     and the panel's content box clips everything inside it. -->
{#if catalog.confirmation}
    <CatalogPurchaseConfirm purchase={catalog.confirmation} />
{/if}

{#if catalog.alert}
    <CatalogAlert alert={catalog.alert} />
{/if}


