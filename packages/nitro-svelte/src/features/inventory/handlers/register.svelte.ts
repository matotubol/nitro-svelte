/** Domain registration surface. Call each group once during its owning component initialization. */
import { inventoryFurniHandler } from './inventoryFurni.handler.svelte';
import { inventoryPlacementHandler } from './inventoryPlacement.handler.svelte';

export const registerInventorySessionHandlers = (): void => {
    inventoryFurniHandler();
    inventoryPlacementHandler();
};
