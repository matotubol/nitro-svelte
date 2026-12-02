/** Domain registration surface. Call each group once during its owning component initialization. */
import { userHandler } from './user.handler.svelte';
import { profileHandler } from './profile.handler.svelte';
import { walletHandler } from './wallet.handler.svelte';

export const registerUserSessionHandlers = (): void => {
    userHandler();
    profileHandler();
    walletHandler();
};
