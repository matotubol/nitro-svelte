/*
 * The top-level search codes the flash client ships with, in tab order. The server may
 * replace them wholesale through NavigatorMetadataMessage; these are the fallback so the
 * window is never left without tabs.
 */
export const NAVIGATOR_OFFICIAL_VIEW = 'official_view';
export const NAVIGATOR_HOTEL_VIEW = 'hotel_view';
export const NAVIGATOR_MYWORLD_VIEW = 'myworld_view';
export const NAVIGATOR_ROOM_ADS_VIEW = 'roomads_view';

export const NAVIGATOR_DEFAULT_SEARCH_CODE = NAVIGATOR_OFFICIAL_VIEW;

export const NAVIGATOR_FALLBACK_SEARCH_CODES = [
    NAVIGATOR_OFFICIAL_VIEW,
    NAVIGATOR_HOTEL_VIEW,
    NAVIGATOR_MYWORLD_VIEW,
    NAVIGATOR_ROOM_ADS_VIEW,
];

/** `setQuickLinks` strips this before naming a saved search after its code. */
export const NAVIGATOR_CATEGORY_PREFIX = 'category__';

/** Older Turbo bookmarks keep the my_rights query code. Habbo's text names it with_rights. */
export const navigatorBlockTitleKey = (code: string): string =>
    'navigator.searchcode.title.' + (code === 'my_rights' ? 'with_rights' : code);

/**
 * roomads and myworld swap the random-room button out for promote-a-room — the flash
 * client's `onSearchResults` shows exactly one of the two, never both.
 */
export const isNavigatorPromoteView = (searchCode: string): boolean =>
    searchCode === NAVIGATOR_ROOM_ADS_VIEW || searchCode === NAVIGATOR_MYWORLD_VIEW;

/** A tab label: the hotel's text if it has one, else the code made readable. */
export const navigatorSearchCodeFallback = (searchCode: string): string =>
    searchCode.replace(/_view$/, '').replace(/_/g, ' ');
