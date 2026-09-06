import type { FurnitureSpecialType, FurnitureTypeEnum } from '@nitrodevco/nitro-api';

import type { CatalogNode, CatalogTree } from './catalogNode';
import { catalogNodePath } from './catalogNode';
import type { CatalogOffer, CatalogProduct } from './catalogOffer';

/** Product predicates are ANDed; alternatives inside each predicate are ORed. */
export type CatalogProductFilter = {
    readonly productTypes?: readonly FurnitureTypeEnum[];
    readonly furnitureCategories?: readonly string[];
    readonly specialTypes?: readonly FurnitureSpecialType[];
};

export type CatalogSearchQuery = {
    readonly scope: 'page' | 'catalog';
    readonly text: string;
    readonly filters?: CatalogProductFilter;
};

export type CatalogSearchResult =
    | { readonly kind: 'pages'; readonly nodes: readonly CatalogNode[] }
    | { readonly kind: 'unavailable'; readonly reason: 'product-index-required' };

const normalize = (text: string): string =>
    text.toLocaleLowerCase().replace(/[\s_-]+/g, '');

const productMatches = (
    product: CatalogProduct,
    filters: CatalogProductFilter,
): boolean =>
    (!filters.productTypes?.length ||
        filters.productTypes.includes(product.productType)) &&
    (!filters.furnitureCategories?.length ||
        (!!product.furnitureData &&
            filters.furnitureCategories.includes(product.furnitureData.category))) &&
    (!filters.specialTypes?.length ||
        (!!product.furnitureData &&
            filters.specialTypes.includes(product.furnitureData.specialType)));

export const filterPageOffers = (
    offers: readonly CatalogOffer[],
    query: CatalogSearchQuery,
): readonly CatalogOffer[] => {
    if (query.scope !== 'page') return offers;
    const needle = normalize(query.text);
    if (!needle && !query.filters) return offers;
    return offers.filter(offer =>
        offer.products.some(
            product =>
                productMatches(product, query.filters ?? {}) &&
                (!needle ||
                    normalize(`${offer.name} ${product.name}`).includes(needle)),
        ),
    );
};

/**
 * The catalog index has page names and offer IDs, not product kinds or prices.
 * Never present a scan of the last loaded page as a complete catalog search.
 * AS3's furnidata/offer-ID search can later supply product results at this boundary.
 */
export const searchCatalogIndex = (
    tree: CatalogTree,
    query: CatalogSearchQuery,
): CatalogSearchResult => {
    const filters = query.filters;
    if (
        filters?.productTypes?.length ||
        filters?.furnitureCategories?.length ||
        filters?.specialTypes?.length
    )
        return { kind: 'unavailable', reason: 'product-index-required' };
    const needle = normalize(query.text);
    const nodes = [...tree.byKey.values()].filter(
        node =>
            node.pageId >= 0 &&
            catalogNodePath(tree, node).every(ancestor => ancestor.visible) &&
            (!needle ||
                catalogNodePath(tree, node).some(ancestor =>
                    normalize(`${ancestor.pageName} ${ancestor.title}`).includes(
                        needle,
                    ),
                )),
    );
    return { kind: 'pages', nodes };
};
