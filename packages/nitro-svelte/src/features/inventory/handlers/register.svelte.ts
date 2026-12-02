/** Domain registration surface. Call each group once during its owning component initialization. */
import { inventoryFurniHandler } from './inventoryFurni.handler.svelte';
import { inventoryPlacementHandler } from './inventoryPlacement.handler.svelte';
import { inventoryBadgesHandler } from './inventoryBadges.handler.svelte';
import { inventoryUnitsHandler } from './inventoryUnits.handler.svelte';

export const registerInventorySessionHandlers = (): void => {
    inventoryFurniHandler();
    inventoryPlacementHandler();
    inventoryBadgesHandler();
    inventoryUnitsHandler();
};
