import { inventoryFurniHandler } from './inventory/inventoryFurni.handler.svelte';
import { inventoryPlacementHandler } from './inventory/inventoryPlacement.handler.svelte';
import { navigatorSessionHandler } from './navigator/navigatorSession.handler.svelte';

/*
 * Handlers for packets the server pushes while a feature's window is closed. MainView
 * calls this once before socket.setReady(). Statically imported, so it lives in the main
 * chunk: packets + state modules only, NEVER view components.
 */
export const registerBackgroundHandlers = (): void => {
    // the tab strip, saved searches and favourites all load at login
    navigatorSessionHandler();

    // furniture arrives while the strip is shut (a purchase, a trade, a pickup), and a
    // repeated placement run continues with the window deliberately hidden
    inventoryFurniHandler();
    inventoryPlacementHandler();

    // messenger: registerMessengerBackground();  — chat arrives while closed
};
