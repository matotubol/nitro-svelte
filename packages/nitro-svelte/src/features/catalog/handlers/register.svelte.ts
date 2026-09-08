/** Domain registration surface. Call each group once during its owning component initialization. */
import { catalogBrowseHandler } from './catalogBrowse.handler.svelte';
import { catalogPurchaseHandler } from './catalogPurchase.handler.svelte';

export const registerCatalogSessionHandlers = (): void => {
    catalogBrowseHandler();
    catalogPurchaseHandler();
};
