/** Domain registration surface. Call each group once during its owning component initialization. */
import { friendsHandler } from './friends.handler.svelte';

export const registerFriendsSessionHandlers = (): void => {
    friendsHandler();
};
