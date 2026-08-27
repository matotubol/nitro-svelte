/*
 * Open-only packet bridge: called once from CatalogView's init, so every
 * subscription dies when the window closes. Packets the server pushes while
 * the catalog is CLOSED belong in features/background.svelte.ts instead.
 *
 *   listen(CatalogPagesListEventMessage, data => catalog.setPageTree(data.root));
 *   listen(CatalogPageMessage, data => catalog.setActivePage(data));
 */
export const catalogHandler = (): void => {
    // intentionally empty until the catalog views land
};
