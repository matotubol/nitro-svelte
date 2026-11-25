/** Headless domain surface. No view or handler registration side effects. */
export { catalogNavigation } from './catalogNavigation.state.svelte';
import { clubGifts } from './clubGifts.state.svelte';

export const clubGiftSummary = {
    get available() {
        return clubGifts.shelf?.available ?? 0;
    },
    refresh: () => clubGifts.refresh(),
};
