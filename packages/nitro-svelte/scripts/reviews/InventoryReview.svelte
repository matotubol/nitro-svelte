<script lang="ts">
    import { AvatarGenderType, UnseenItemCategory } from '@nitrodevco/nitro-api';
    import InventoryView from '../../src/features/inventory/InventoryView.svelte';
    import { inventory } from '../../src/features/inventory/inventory.state.svelte';
    import { inventoryUnits } from '../../src/features/inventory/inventoryUnits.state.svelte';
    import { inventoryUnseen } from '../../src/features/inventory/inventoryUnseen.state.svelte';
    import { inventoryBadges } from '../../src/features/inventory/inventoryBadges.state.svelte';
    import { room } from '../../src/features/room/api';
    import { NotificationStack } from '../../src/features/notifications';
    import { windows } from '../../src/runtime/windows/windows.state.svelte';
    import {
        item,
        stuff,
    } from '../../src/features/inventory/__tests__/inventoryFixtures';
    import { furniData } from '../../src/runtime/assets/furniData.state.svelte';

    const fenceStack = Array.from({ length: 6 }, (_, index) =>
        item(index + 1, { spriteId: 6231 }),
    );
    const samples = [
        ...fenceStack,
        ...Object.values(furniData.floorItems)
            .filter(f => f.id !== 6231)
            .slice(0, 204)
            .map((f, index) =>
                item(fenceStack.length + index + 1, {
                    spriteId: f.id,
                    stuffData: stuff(index === 1 ? { rarity: 5 } : {}),
                }),
            ),
    ];
    function seed() {
        inventory.loadStrip(samples);
        inventoryUnits.receivePets(1, 0, [
            {
                kind: 'pet',
                id: 10,
                name: 'Daisy',
                figure: '0 0 ffffff 0',
                typeId: 0,
                level: 1,
                rarityLevel: -1,
            },
            {
                kind: 'pet',
                id: 11,
                name: 'Fern',
                figure: '16 0 008800 0',
                typeId: 16,
                level: 3,
                rarityLevel: 5,
            },
        ]);
        inventoryUnits.bots.replace([
            {
                kind: 'bot',
                id: 12,
                name: 'Ada',
                motto: 'Welcome to my room!',
                figure: 'hd-180-1.hr-100-40.ch-210-66.lg-270-82.sh-290-80',
                gender: AvatarGenderType.Female,
            },
        ]);
        inventoryBadges.loadBadges([
            { id: 1, code: 'ADM', rarity: 0, ownerCount: 1, unseen: false },
            {
                id: 2,
                code: 'ACH_AllTimeHotelPresence7',
                rarity: 0,
                ownerCount: 1,
                unseen: false,
            },
            { id: 3, code: 'ACH_AvatarTags1', rarity: 0, ownerCount: 1, unseen: false },
        ]);
        inventoryBadges.applyEquipped([]);
    }
    room.id = 42;
    room.phase = 'ready';
    room.setOwner(false);
    seed();
    windows.show('inventory');
</script>

<div class="relative z-10 flex gap-3 p-3 text-white">
    <button onclick={() => windows.show('inventory')}>Open inventory</button>
    <button onclick={seed}>Populated</button>
    <button
        onclick={() => {
            inventory.loadStrip([]);
            inventoryUnits.receivePets(1, 0, []);
            inventoryUnits.bots.replace([]);
        }}>Empty</button
    >
    <button
        onclick={() =>
            inventoryUnseen.receive([
                { category: UnseenItemCategory.Pet, itemIds: [10, 11] },
            ])}>Unseen pets</button
    >
    <button onclick={() => room.setOwner(false)}>Visitor</button>
    <button onclick={() => room.setOwner(true)}>Owner</button>
</div>
<div id="ui-container" class="pointer-events-none absolute inset-0 overflow-hidden">
    {#if windows.isVisible('inventory')}<InventoryView />{/if}
    <NotificationStack top={38} />
</div>
