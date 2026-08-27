import { NavigatorSearchResultBlocksMessage } from '@nitrodevco/nitro-packets';

import { listen } from '#base/core/net/listen.svelte';

import { navigator } from './navigator.state.svelte';
import { toNavigatorResultBlock } from './navigatorRoom';

/*
 * Search results. Open-only: a search never starts from anywhere but the window, so this
 * subscription dies with it while the results themselves survive in the state singleton
 * and are still on screen the next time it opens.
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
};
