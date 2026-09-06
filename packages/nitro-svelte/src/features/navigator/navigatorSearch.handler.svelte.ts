import { NavigatorSearchResultBlocksMessage } from '@nitrodevco/nitro-packets';
import { untrack } from 'svelte';

import { listen } from '#base/core/net/listen.svelte';
import { socket } from '#base/core/net/socket.svelte';

import { navigator } from './navigator.state.svelte';
import { toNavigatorResultBlock } from './navigatorRoom';

/*
 * Search results. Open-only: a search never starts from anywhere but the window, so this
 * subscription dies with it while the results themselves survive in the state singleton
 * and stay on screen while the next open refreshes them.
 */
export const navigatorSearchHandler = (): void => {
    listen(NavigatorSearchResultBlocksMessage, data =>
        navigator.setSearchResult(
            data.searchCodeOriginal,
            data.filteringData,
            // the wire shape stops here (CLAUDE.md, "Adding a packet flow" step 2)
            data.blocks.map(toNavigatorResultBlock),
        ),
    );

    // FeatureHost mounts this bridge on every open. Wait for the connection to be
    // ready, then refresh once; result/filter changes must not trigger another search.
    $effect(() => {
        if (socket.phase !== 'ready') return;

        untrack(() => navigator.refresh());

        // Closing removes the result listener, so its outstanding search is abandoned.
        return () => {
            navigator.stopSearching();
            navigator.closeInfoRoom();
        };
    });
};
