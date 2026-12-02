<script lang="ts">
    import CatalogText from './components/CatalogText.svelte';
    import { untrack } from 'svelte';
    import { catalogNavigation } from '#base/features/catalog/catalogNavigation.state.svelte';
    import { furniData } from '#base/runtime/assets/furniData.state.svelte';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { resolveCatalogLayout } from './layouts/catalogPageLayouts';
    import { catalogShell } from './layouts/catalogShell';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import CatalogSearch from './components/CatalogSearch.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';

    import { catalog } from './catalog.state.svelte';
    import { catalogPurchaseAnimation } from './catalogPurchaseAnimation';
    import CatalogAlert from './components/CatalogAlert.svelte';
    import CatalogHeader from './components/CatalogHeader.svelte';
    import CatalogNavigation from './components/CatalogNavigation.svelte';
    import CatalogPage from './components/CatalogPage.svelte';
    import CatalogPurchaseConfirm from './components/CatalogPurchaseConfirm.svelte';
    import CatalogGiftConfirmation from './components/CatalogGiftConfirmation.svelte';
    import CatalogGiftWrapping from './components/CatalogGiftWrapping.svelte';

    $effect(() => {
        if (catalog.tree && catalogNavigation.request)
            untrack(() => catalog.navigateToRequestedPage());
    });

    const featured = $derived(
        resolveCatalogLayout(catalog.activePage?.layoutCode ?? '')?.template ===
            'frontpage_featured',
    );
    const pageRegion = $derived(
        featured
            ? {
                  ...catalogShell.regions.page,
                  x: catalogShell.regions.search.x,
                  width:
                      catalogShell.regions.page.width +
                      catalogShell.regions.page.x -
                      catalogShell.regions.search.x,
              }
            : catalogShell.regions.page,
    );
    const tabs = $derived(
        catalog.tree?.topLevel
            .filter(node => node.visible)
            .map(node => ({ id: node.key, label: node.title })) ?? [],
    );

    /*
     * The index is fetched on first open and only then. It is gated on furnidata because
     * every offer resolves its sprites against it: a page decoded before that 39 MB
     * stream lands would list nothing, and no packet repeats to correct it.
     */
    $effect(() => {
        if (!furniData.isReady || catalog.tree) return;

        catalog.requestIndex();
    });

    const selectTab = (key: string) => {
        const node = catalog.tree?.byKey.get(key);

        if (node) catalog.activate(node);
    };
</script>

<FloatingPanel
    id="catalog"
    inert={!!catalog.confirmation}
    variant={3}
    edgeToEdge
    contentBottomInset={catalogShell.margins.bottom}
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
            >
                {#snippet tabLabel(item)}
                    <CatalogText
                        text={item.label}
                        textStyle="button_shiny_regular"
                        color="#000000"
                        center
                        truncate
                    />
                {/snippet}
            </TabStrip>
        </div>
        <div style={regionStyle(catalogShell, catalogShell.regions.header)}>
            <CatalogHeader />
        </div>
        {#if !featured}
            <div style={regionStyle(catalogShell, catalogShell.regions.search)}>
                <CatalogSearch />
            </div>
            <div style={regionStyle(catalogShell, catalogShell.regions.navigation)}>
                <CatalogNavigation />
            </div>
        {/if}
        <div
            class="overflow-hidden"
            style={regionStyle(catalogShell, pageRegion)}
            use:catalogPurchaseAnimation
        >
            <CatalogPage />
        </div>
    </div>
</FloatingPanel>

<!-- Siblings of the panel, not children: both cover the window they were opened from,
     and the panel's content box clips everything inside it. -->
{#if catalog.confirmation?.kind === 'gift'}
    <CatalogGiftWrapping
        offer={catalog.confirmation.offer}
        onclose={() => catalog.closePurchase()}
    />
{:else if catalog.confirmation}
    <CatalogPurchaseConfirm purchase={catalog.confirmation} />
{/if}
<CatalogGiftConfirmation />

{#if catalog.dialogAlert}
    <CatalogAlert alert={catalog.dialogAlert} />
{/if}
