<script lang="ts">
    import { i18n } from '#base/core/i18n.state.svelte';
    import FloatingPanel from '#base/ui/FloatingPanel.svelte';

    import { inventory } from './inventory.state.svelte';
    import InventoryFurniFilters from './components/InventoryFurniFilters.svelte';
    import InventoryFurniGrid from './components/InventoryFurniGrid.svelte';
    import InventoryFurniPreview from './components/InventoryFurniPreview.svelte';

    /*
     * The furniture strip. There is no tab row yet on purpose: pets, bots and badges are
     * four more wire flows that do not exist on this client, and three tabs that open
     * onto nothing are worse than one window that does what it says. `WindowName` already
     * treats the inventory as ONE window with switchable content (CLAUDE.md, Feature
     * modules), so adding them later costs a tab strip and no plumbing.
     *
     * The wire bridges are NOT registered here — they live in features/background.svelte
     * because items arrive, and a placement run continues, while this window is shut.
     */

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
>
    <div class="inventory">
        <InventoryFurniFilters />

        <div class="body">
            <InventoryFurniGrid />
            <InventoryFurniPreview />
        </div>
    </div>
</FloatingPanel>

<style>
    .inventory {
        display: flex;
        width: var(--spacing-inv-w);
        height: var(--spacing-inv-h);
        flex-direction: column;
        gap: 4px;
    }

    .body {
        display: flex;
        min-height: 0;
        flex: 1 1 auto;
        gap: 6px;
    }
</style>
