import type { Component } from 'svelte';
import type { CatalogPage } from './catalogOffer';

export type CatalogLayoutProps = { page: CatalogPage };
type CatalogLayoutModule = { default: Component<CatalogLayoutProps> };
type CatalogLayoutLoader = () => Promise<CatalogLayoutModule>;

/** HabboCatalogCom maps default_3x3 to the imported layout_default_ubuntu XML.
 * Manifest aliases alone do not establish support: bots/effects/grouping need widgets.
 * Add a layout with one lazy entry; page IDs and tab names never choose a renderer.
 */
const defaultLayout: CatalogLayoutLoader = () =>
    import('./components/CatalogDefaultPage.svelte');
const layouts: ReadonlyMap<string, CatalogLayoutLoader> = new Map([
    ['default_3x3', defaultLayout],
    ['clothing', defaultLayout],
    ['spaces_new', () => import('./components/CatalogSpacesPage.svelte')],
]);

export const catalogLayoutLoader = (
    layoutCode: string,
): CatalogLayoutLoader | undefined => layouts.get(layoutCode);
