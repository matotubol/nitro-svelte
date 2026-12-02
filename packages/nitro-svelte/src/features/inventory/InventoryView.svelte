<script lang="ts">
    import { untrack, type Snippet } from 'svelte';
    import { trading } from '#base/features/room/api';
    import { config } from '#base/runtime/config/config.state.svelte';
    import { loadFlashFont } from '#base/runtime/assets/flashFonts';
    import { i18n } from '#base/runtime/localization/i18n.state.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import FlashLabel from '#base/ui/surfaces/FlashLabel.svelte';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';
    import { inventory, type InventoryTab } from './inventory.state.svelte';
    import { inventoryUnits } from './inventoryUnits.state.svelte';
    import { inventoryUnseen } from './inventoryUnseen.state.svelte';
    import UnseenCount from '#base/ui/surfaces/UnseenCount.svelte';
    import { inventoryLayout as layout } from './layouts/inventoryLayout';
    import { inventoryPages as pages } from './layouts/inventoryPages.generated';
    import InventoryFurniFilters from './components/InventoryFurniFilters.svelte';
    import InventoryFurniGrid from './components/InventoryFurniGrid.svelte';
    import InventoryFurniPreview from './components/InventoryFurniPreview.svelte';
    import InventoryBadges from './components/InventoryBadges.svelte';
    import InventoryUnits from './components/InventoryUnits.svelte';
    import InventoryStatus from './components/InventoryStatus.svelte';

    const {
        extension,
        extensionHeight = 0,
    }: {
        extension?: Snippet<[minimized: boolean, resume: () => void]>;
        extensionHeight?: number;
    } = $props();

    const tabs = $derived(
        pages.tabs
            .filter(tab => tab.id !== 'rentables' && tab.id !== 'collectibles')
            .filter(
                tab => tab.id !== 'bots' || config.getBoolean('inventory.bots.enabled'),
            )
            .map(tab => ({
                id: tab.id,
                label: i18n.t(tab.caption),
                disabled: trading.active && tab.id !== 'furni',
            })),
    );
    const active = $derived(
        tabs.find(t => t.id === inventory.selectedTab)?.id ?? 'furni',
    );
    const isTradePage = $derived(active === 'furni');
    const height = $derived(
        extensionHeight > 0 && isTradePage
            ? layout.minimumHeight
            : inventory.windowHeight,
    );
    const listing = $derived(
        active === 'pets' || active === 'bots' ? inventoryUnits[active] : undefined,
    );
    const loaded = $derived(listing ? listing.loaded : inventory.isLoaded);
    const count = $derived(
        listing ? listing.items.length : inventory.strip.groups.length,
    );
    const onretry = $derived.by(() => {
        const list = listing;
        if (list?.timedOut) return () => list.load();
        if (active === 'furni' && inventory.requestTimedOut)
            return () => inventory.requestFurniture();
        return undefined;
    });

    $effect(() => {
        if (active === 'furni' && !inventory.isLoaded)
            untrack(() => inventory.requestFurniture());
        const list = listing;
        if (list && !list.loaded) untrack(() => list.load());
    });
    $effect(() => () => {
        inventory.leaveTab();
    });
</script>

<FloatingPanel
    id="inventory"
    title={i18n.t('inventory.title', 'Inventory')}
    variant={3}
    frameTint="#418db0"
    initialX={inventory.windowPosition.x}
    initialY={inventory.windowPosition.y}
    onmove={(x, y) => {
        inventory.windowPosition = { x, y };
    }}
    keepInViewport
    width={layout.width}
    height={height + extensionHeight}
    minWidth={layout.width}
    minHeight={layout.minimumHeight}
    resizeDirection="y"
    resizable={!extensionHeight && config.getBoolean('inventory.allow.scaling')}
    onresize={(_, h) => (inventory.windowHeight = h)}
    ontitleaction={() => (inventory.windowHeight = layout.minimumHeight)}
    contentHorizontalInset={layout.margins.left}
    contentTopInset={layout.margins.top}
    contentBottomInset={layout.margins.bottom}
    contentClass="text-black text-[12px]"
>
    <div class="relative min-h-0 w-full flex-1">
        <div
            class="inventory-tab-content pixel-art pointer-events-none absolute inset-x-0"
            style:top={pages.tabContent.y + 'px'}
            style:bottom={pages.tabContextHeight -
                pages.tabContent.y -
                pages.tabContent.height +
                'px'}
        ></div>
        <TabStrip
            {tabs}
            selected={active}
            onselect={(tab: InventoryTab) => inventory.selectTab(tab)}
            label={i18n.t('inventory.title', 'Inventory')}
            variant={3}
            inset={pages.tabSelector.x}
            gap={0}
            itemHeight={pages.tabSelector.height}
            fitLabels
            showTitles={false}
        >
            {#snippet tabLabel(item: { id: InventoryTab; label: string })}
                {@const unseen = inventoryUnseen.count(item.id)}
                <span class="flex items-center">
                    <FlashLabel
                        text={item.label}
                        textStyle="button_shiny_regular"
                        inline
                        autoSizeField
                        onloadfont={loadFlashFont}
                    />
                    {#if unseen}
                        <span class="ml-[3px] self-start"
                            ><UnseenCount
                                count={unseen}
                                onloadfont={loadFlashFont}
                            /></span
                        >
                    {/if}
                </span>
            {/snippet}
        </TabStrip>
        {#if active !== 'badges' && (!loaded || count === 0)}
            <InventoryStatus loading={!loaded} {onretry} />
        {:else}
            <div
                style={regionStyle(pages.top, pages.content)}
                role="tabpanel"
                aria-label={tabs.find(t => t.id === active)?.label}
            >
                {#if active === 'badges'}<InventoryBadges />
                {:else if active === 'pets' || active === 'bots'}<InventoryUnits
                        tab={active}
                    />
                {:else}
                    <div
                        style={regionStyle(
                            pages.content,
                            layout.regions.options_container,
                        )}
                    >
                        <InventoryFurniFilters />
                    </div>
                    <div
                        style={regionStyle(pages.content, {
                            ...layout.regions.grid_container,
                            vertical: 'stretch',
                        })}
                    >
                        <InventoryFurniGrid />
                    </div>
                    <div
                        style={regionStyle(pages.content, {
                            ...layout.regions.preview_container,
                            vertical: 'stretch',
                        })}
                    >
                        <InventoryFurniPreview />
                    </div>
                {/if}
            </div>
        {/if}
    </div>
    {@render extension?.(!isTradePage, () => inventory.selectTab('furni'))}
</FloatingPanel>

<style>
    .inventory-tab-content {
        border-image: var(--tabcontent-3-default-src) 15 0 0 fill / 15px 0 0;
    }
</style>
