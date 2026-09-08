<script lang="ts">
    import NavigatorRoomCreator from '../../src/features/navigator/components/NavigatorRoomCreator.svelte';
    import { navigator } from '../../src/features/navigator/navigator.state.svelte';
    import InventoryView from '../../src/features/inventory/InventoryView.svelte';
    import { inventory } from '../../src/features/inventory/inventory.state.svelte';
    import {
        item,
        stuff,
    } from '../../src/features/inventory/__tests__/inventoryFixtures';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { i18n } from '../../src/runtime/localization/i18n.state.svelte';
    import { config } from '../../src/runtime/config/config.state.svelte';
    import { FurnitureTypeEnum } from '@nitrodevco/nitro-api';
    config.set({ 'catalog.asset.url': 'http://localhost:5555/c_images/catalogue' });
    furniData.parseWallItems(
        Array.from({ length: 80 }, (_, i) => ({
            id: i + 1,
            classname: 'floor',
            name: 'Floor ' + (i + 1),
            description: 'A floor covering for your room.',
            revision: 1,
        })),
    );
    i18n.addFurnitureTexts(Object.values(furniData.wallItems));
    const samples = Array.from({ length: 80 }, (_, i) =>
        item(i + 1, {
            type: FurnitureTypeEnum.Wall,
            isWallItem: true,
            spriteId: i + 1,
            stuffData: stuff({ legacy: '101' }),
        }),
    );
    inventory.loadStrip([...samples, item(100, { ...samples[0], itemId: 100 })]);
</script>

<div class="p-3">
    <button onclick={() => navigator.openCreator()}>Create room</button>
    <button onclick={() => inventory.loadStrip(samples)}>Populated</button>
    <button onclick={() => inventory.loadStrip([])}>Empty</button>
</div>
<InventoryView />
{#if navigator.isCreatorOpen}<NavigatorRoomCreator />{/if}
