import { navigatorSessionHandler } from './navigator/navigatorSession.handler.svelte';

/*
 * Handlers for packets the server pushes while a feature's window is closed. MainView
 * calls this once before socket.setReady(). Statically imported, so it lives in the main
 * chunk: packets + state modules only, NEVER view components.
 */
export const registerBackgroundHandlers = (): void => {
    // the tab strip, saved searches and favourites all load at login
    navigatorSessionHandler();

    // messenger: registerMessengerBackground();  — chat arrives while closed
    // wallet:    registerWalletBackground();     — credits/duckets push unprompted
};
