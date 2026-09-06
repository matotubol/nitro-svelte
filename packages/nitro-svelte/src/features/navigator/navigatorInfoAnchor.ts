import type { NavigatorAnchor } from './navigator.state.svelte';

/** RoomEntryElementFactory: click/info hover use the icon; row/tile hover use the entry. */
export function navigatorInfoAnchor(
    element: HTMLElement,
    region: 'info' | 'row' | 'tile' = 'info',
): NavigatorAnchor {
    const rect = element.getBoundingClientRect();
    return {
        x: rect.right + (region === 'row' ? 20 : region === 'tile' ? -6 : 0),
        y: rect.top + rect.height / 2 + (region === 'tile' ? 56 : 0),
    };
}
