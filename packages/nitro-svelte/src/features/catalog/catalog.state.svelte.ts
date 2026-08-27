import { connectionScope } from '#base/lib/Scope';

/*
 * Catalog domain state — one rune class, methods are the only writers. The
 * singleton persists across window open/close (data survives, no refetch);
 * it is connection-scoped, so a new server session resets it automatically.
 */
class CatalogState {
    activePageId: number | undefined = $state(undefined);
    searchText = $state('');

    constructor() {
        connectionScope.onReset(() => this.reset());
    }

    reset(): void {
        this.activePageId = undefined;
        this.searchText = '';
    }
}

export const catalog = new CatalogState();
