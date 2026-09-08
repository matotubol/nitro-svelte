import {
    CatalogIndexMessage,
    CatalogPageMessage,
    CatalogPublishedMessage,
    ProductOfferEventMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';

import { CATALOG_TYPE, catalog } from '../catalog.state.svelte';
import { buildCatalogTree } from '../catalogNode';
import { toCatalogOffer, toCatalogPage } from '../catalogOffer';

/*
 * The browsing half of the catalog wire: the index, the page behind a click, and the
 * single offer the server can push on its own. Background registration retains
 * in-flight replies and republish invalidation while the window is closed.
 *
 * Every packet is filtered on the catalog type. A hotel that runs the builders' club
 * catalog answers on the same headers, and its pages must not land in this window.
 */
export const catalogBrowseHandler = (): void => {
    listen(CatalogIndexMessage, data => {
        if (data.catalogType !== CATALOG_TYPE) return;

        // the wire tree stops here (CONTRIBUTION.md, "How Svelte and packets fit together")
        catalog.setTree(buildCatalogTree(data.root));
    });

    listen(CatalogPageMessage, data => {
        if (data.page.catalogType !== CATALOG_TYPE) return;

        catalog.setPage(toCatalogPage(data.page), data.page.offerId);
    });

    listen(ProductOfferEventMessage, data => {
        const offer = toCatalogOffer(data.offer);

        if (offer) catalog.setProductOffer(offer);
    });

    /*
     * Staff republished the shop: every page id in hand may now point somewhere else.
     * Dropping the tree re-arms the index request in CatalogView, so an open window
     * reloads itself rather than serving stale pages.
     */
    listen(CatalogPublishedMessage, () => catalog.invalidateIndex());
};
