<script lang="ts">
    import {
        FurnitureSpecialType,
        FurnitureTypeEnum,
        LegacyDataType,
    } from '@nitrodevco/nitro-api';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';
    import { inventory } from '../../src/features/inventory/inventory.state.svelte';
    import InventoryView from '../../src/features/inventory/InventoryView.svelte';
    import type { InventoryItem } from '../../src/features/inventory/inventoryItem';
    const floor = Object.values(furniData.floorItems).find(
        item => item.className === 'club_sofa',
    )!;
    const wall = Object.values(furniData.wallItems).find(
        item => !['floor', 'wallpaper', 'landscape'].includes(item.className),
    )!;
    const covering = Object.values(furniData.wallItems).find(
        item => item.className === 'floor',
    )!;
    const samples: InventoryItem[] = [floor, wall, covering].map((data, index) => {
        const stuffData = new LegacyDataType();
        stuffData.setString(index === 2 ? '110' : '0');
        return {
            itemId: index + 1,
            type: index ? FurnitureTypeEnum.Wall : FurnitureTypeEnum.Floor,
            spriteId: data.id,
            category:
                index === 2 ? FurnitureSpecialType.Floor : FurnitureSpecialType.Default,
            stuffData,
            extra: 0,
            isWallItem: index > 0,
            isGroupable: true,
            isTradeable: true,
            isRecyclable: true,
            isRented: false,
            hasRentPeriodStarted: false,
            secondsToExpiration: -1,
            flatId: -1,
        };
    });
    inventory.loadStrip(samples);
</script>

<div class="p-4">
    Live inventory preview fixture. No server connection or placement.
    <button onclick={() => inventory.loadStrip([])}>Empty</button>
    <button onclick={() => inventory.loadStrip(samples)}>Restore items</button>
</div>
<InventoryView />
