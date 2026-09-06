<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import { windows } from '#base/core/windows.state.svelte';
    import Button from '#base/ui/controls/Button.svelte';
    import TabStrip from '#base/ui/controls/TabStrip.svelte';
    import { regionStyle } from '#base/ui/layout/layout';
    import { inventoryLayout as layout } from './layouts/inventoryLayout';
    import FloatingPanel from '#base/ui/windows/FloatingPanel.svelte';

    import { inventory } from './inventory.state.svelte';
    import InventoryFurniFilters from './components/InventoryFurniFilters.svelte';
    import InventoryFurniGrid from './components/InventoryFurniGrid.svelte';
    import InventoryFurniPreview from './components/InventoryFurniPreview.svelte';

    /*
     * `HabboInventory.checkCategoryInitilization`: opening the strip loads it once, and
     * an invalidate arriving while it is open drops the flag, so the effect re-fires and
     * the reload is immediate rather than waiting for the next open.
     */
    $effect(() => {
        if (inventory.isLoaded) return;

        inventory.requestFurniture();
    });

    /*
     * `FurniModel.closingInventoryView`: the unseen markers clear when the strip is put
     * away. Closing the window unmounts the feature, so the teardown IS the close hook —
     * no visibility flag to watch, and it fires just as well when a placement hides the
     * window mid-run.
     */
    $effect(() => () => inventory.markSeen());
</script>

<FloatingPanel
    id="inventory"
    title={i18n.t('inventory.title', 'Inventory')}
    initialX={220}
    initialY={90}
    variant={3}
    width={layout.width}
    height={layout.height}
    contentHorizontalInset={layout.margins.left}
    contentTopInset={layout.margins.top}
    contentBottomInset={layout.margins.bottom}
    contentClass="text-black text-[12px]"
>
    <div class="relative h-full w-full">
        <TabStrip
            tabs={[{ id: 'furni', label: i18n.t('inventory.furni', 'Furniture') }]}
            selected="furni"
            onselect={() => undefined}
            label={i18n.t('inventory.title', 'Inventory')}
            variant={3}
            inset={8}
            gap={0}
            itemWidth={107}
        />
        {#if !inventory.isLoaded}
            <div
                class="absolute top-[27px] left-[6px] grid h-[268px] w-[264px] place-items-center"
                role="status"
            >
                <img
                    src="/assets/images/layouts/inventory_download_icon.png"
                    alt={i18n.t('generic.loading', 'Loading�')}
                    class="[image-rendering:pixelated]"
                />
            </div>
        {:else if inventory.strip.groups.length === 0}
            <div class="absolute top-[20px] left-0 h-[278px] w-[478px]">
                <div
                    class="absolute top-[42px] left-[46px] grid size-[180px] place-items-center"
                >
                    <img
                        src="/assets/images/layouts/inventory_inventory_empty.png"
                        alt=""
                        class="[image-rendering:pixelated]"
                    />
                </div>
                <div
                    class="absolute top-[64px] left-[287px] flex w-[176px] flex-col gap-[5px]"
                >
                    <strong class="text-[#dd0000]"
                        >{i18n.t(
                            'inventory.empty.title',
                            'Your inventory is empty',
                        )}</strong
                    >
                    <span
                        >{i18n.t(
                            'inventory.empty.desc',
                            'Visit the shop to find furniture for your room.',
                        )}</span
                    >
                </div>
                <Button
                    variant={3}
                    class="absolute top-[225px] left-[241px] h-[51px] w-[149px]"
                    onclick={() => windows.show('catalog')}
                >
                    {i18n.t('inventory.open.catalog', 'Open shop')}
                </Button>
            </div>
        {:else}
            <div style={regionStyle(layout, layout.regions.contentArea)}>
                <div style={regionStyle(layout, layout.regions.options_container)}>
                    <InventoryFurniFilters />
                </div>
                <div style={regionStyle(layout, layout.regions.grid_container)}>
                    <InventoryFurniGrid />
                </div>
                <div style={regionStyle(layout, layout.regions.preview_container)}>
                    <InventoryFurniPreview />
                </div>
            </div>
        {/if}
    </div>
</FloatingPanel>
