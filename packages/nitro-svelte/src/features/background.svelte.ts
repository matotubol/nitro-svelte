import { roomSettingsHandler } from '#base/core/room/roomSettings.handler.svelte';
import { catalogBrowseHandler } from './catalog/catalogBrowse.handler.svelte';
import { catalogPurchaseHandler } from './catalog/catalogPurchase.handler.svelte';
import { clothingHandler } from '#base/core/clothing/clothing.handler.svelte';
import { inventoryFurniHandler } from './inventory/inventoryFurni.handler.svelte';
import { inventoryPlacementHandler } from './inventory/inventoryPlacement.handler.svelte';
import { navigatorSessionHandler } from './navigator/navigatorSession.handler.svelte';
import { wiredChangesHandler } from './wired/wiredChanges.handler.svelte';
import { avatarEditorInventoryHandler } from './avatarEditor/avatarEditorInventory.handler.svelte';

/*
 * Handlers for packets the server pushes while a feature's window is closed. MainView
 * calls this once before socket.setReady(). Statically imported, so it lives in the main
 * chunk: packets + state modules only, NEVER view components.
 */
export const registerBackgroundHandlers = (): void => {
    roomSettingsHandler();
    catalogBrowseHandler();
    catalogPurchaseHandler();
    clothingHandler();
    avatarEditorInventoryHandler();
    // the tab strip, saved searches and favourites all load at login
    navigatorSessionHandler();

    // furniture arrives while the strip is shut (a purchase, a trade, a pickup), and a
    // repeated placement run continues with the window deliberately hidden
    inventoryFurniHandler();
    inventoryPlacementHandler();

    // a save's answer can land after the rail was closed, and somebody else's save must
    // be on record before it is reopened over a version that has moved on
    wiredChangesHandler();

    // messenger: registerMessengerBackground();  — chat arrives while closed
};
