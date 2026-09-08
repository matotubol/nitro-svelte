/** Domain registration surface. Call each group once during its owning component initialization. */
import { wiredChangesHandler } from './wiredChanges.handler.svelte';
import { wiredEditorHandler } from './wiredEditor.handler.svelte';

export const registerWiredSessionHandlers = (): void => {
    wiredChangesHandler();
};

export const registerWiredWindowHandlers = (): void => {
    wiredEditorHandler();
};
