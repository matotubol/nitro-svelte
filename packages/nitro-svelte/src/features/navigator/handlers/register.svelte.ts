/** Domain registration surface. Call each group once during its owning component initialization. */
import { roomSettingsHandler } from './roomSettings.handler.svelte';
import { navigatorSessionHandler } from './navigatorSession.handler.svelte';
import { navigatorSearchHandler } from './navigatorSearch.handler.svelte';

export const registerNavigatorSessionHandlers = (): void => {
    roomSettingsHandler();
    navigatorSessionHandler();
};

export const registerNavigatorWindowHandlers = (): void => {
    navigatorSearchHandler();
};
