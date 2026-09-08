import {
    NAVIGATOR_FILTER_PREFIX,
    NavigatorSearchFilterType,
} from '@nitrodevco/nitro-api';

/*
 * The server echoes the running filter back as one string, so the dropdown and the text
 * box are derived from it rather than tracked separately. The prefix table itself lives
 * in nitro-api next to the enum it keys — one copy, or the two drift.
 */
const PREFIXED_TYPES = [
    NavigatorSearchFilterType.RoomName,
    NavigatorSearchFilterType.Owner,
    NavigatorSearchFilterType.Tag,
    NavigatorSearchFilterType.Group,
];

/** `owner:frank` -> [Owner, 'frank']; anything unprefixed searches everything. */
export const splitNavigatorFilter = (
    filteringData: string,
): [NavigatorSearchFilterType, string] => {
    for (const type of PREFIXED_TYPES) {
        const prefix = NAVIGATOR_FILTER_PREFIX[type];

        if (filteringData.startsWith(prefix))
            return [type, filteringData.slice(prefix.length)];
    }

    return [NavigatorSearchFilterType.Anything, filteringData];
};

export const joinNavigatorFilter = (
    filterType: NavigatorSearchFilterType,
    filterText: string,
): string =>
    filterText.length ? NAVIGATOR_FILTER_PREFIX[filterType] + filterText : '';
