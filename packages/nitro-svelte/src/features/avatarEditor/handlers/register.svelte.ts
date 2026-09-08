/** Domain registration surface. Call each group once during its owning component initialization. */
import { avatarEditorInventoryHandler } from './avatarEditorInventory.handler.svelte';
import { avatarEditorSessionHandler } from './avatarEditorSession.handler.svelte';

export const registerAvatarEditorSessionHandlers = (): void => {
    avatarEditorInventoryHandler();
};

export const registerAvatarEditorWindowHandlers = (): void => {
    avatarEditorSessionHandler();
};
