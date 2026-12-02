import { inventoryBadges } from './inventoryBadges.state.svelte';
import type { InventoryCopyTarget } from './inventoryPlacement';
import { inventory } from './inventory.state.svelte';
import { inventoryUnseen } from './inventoryUnseen.state.svelte';
import { windows } from '#base/runtime/windows/windows.state.svelte';

export const inventoryUnseenCount = (): number => inventoryUnseen.total;

export function openBadgeInventory(): void {
    inventory.selectTab('badges');
    windows.show('inventory');
}

export type { InventoryCopyTarget } from './inventoryPlacement';

export const loadInventoryForPlacement = (): void => {
    if (!inventory.isLoaded) inventory.requestFurniture();
};

export const canPlaceOwnedFurniture = (itemId: number): boolean =>
    inventory.canPlaceOwnedItem(itemId);
export const placeOwnedFurniture = (itemId: number): boolean =>
    inventory.placeOwnedItem(itemId);

export const canPlaceOwnedCopy = (target: InventoryCopyTarget): boolean =>
    inventory.canPlaceCopy(target);

export const placeOwnedCopy = (target: InventoryCopyTarget): boolean =>
    inventory.placeCopy(target);

export { badgeName, badgeDescription } from './inventoryBadge';
export const getOwnedBadges = () => inventoryBadges.badges;
export const ownedBadgeLoadState = () =>
    inventoryBadges.isLoaded
        ? 'ready'
        : inventoryBadges.requestTimedOut
          ? 'timeout'
          : 'loading';
export const retryOwnedBadges = () => inventoryBadges.retryRequest();
export const loadOwnedBadges = (): void => {
    if (!inventoryBadges.isLoaded) inventoryBadges.requestBadges();
};
