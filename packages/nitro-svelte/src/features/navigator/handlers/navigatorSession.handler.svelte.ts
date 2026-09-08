import {
    CanCreateRoomMessage,
    FavouriteChangedMessage,
    FavouritesMessage,
    FlatCreatedMessage,
    NavigatorCollapsedCategoriesMessage,
    NavigatorMetadataMessage,
    NavigatorSavedSearchesMessage,
    NavigatorSettingsMessage,
    NewNavigatorPreferencesMessage,
    RoomEntryInfoMessage,
    UserFlatCatsMessage,
    UserObjectMessage,
} from '@nitrodevco/nitro-packets';

import { listen } from '#base/runtime/net/listen.svelte';
import { room } from '#base/features/room/api';
import { windows } from '#base/runtime/windows/windows.state.svelte';

import { navigator } from '../navigator.state.svelte';
import { toNavigatorCategories } from '../navigatorCategory';

/*
 * The navigator's session-lifetime wire surface: everything the server pushes whether or
 * not the window is open. Registered from app/session/registerSession.svelte.ts, so the tab
 * strip, the saved searches and the favourites are already loaded the first time the
 * player opens the window.
 *
 * The search itself is not here — a search only ever starts from the open window, so it
 * lives in navigatorSearch.handler and dies with it.
 */
export const navigatorSessionHandler = (): void => {
    // `HabboNewNavigator.onUserObject` — the metadata request rides in on login
    listen(UserObjectMessage, () => navigator.initialize());

    listen(NavigatorMetadataMessage, data =>
        navigator.setTopLevelContexts(data.topLevelContexts),
    );

    listen(NavigatorSavedSearchesMessage, data =>
        navigator.setSavedSearches(data.savedSearches),
    );

    listen(NavigatorCollapsedCategoriesMessage, data =>
        navigator.setCollapsedCategoryIds(data.collapsedCategoryIds),
    );

    listen(NewNavigatorPreferencesMessage, data =>
        navigator.setPreferences(data.leftPaneHidden),
    );

    listen(NavigatorSettingsMessage, data => navigator.setHomeRoomId(data.homeRoomId));

    listen(FavouritesMessage, data =>
        navigator.setFavourites(data.limit, data.favoriteRoomIds),
    );

    listen(FavouriteChangedMessage, data =>
        navigator.setFavourite(data.roomId, data.added),
    );

    // the wire shape stops here: only visible categories, with their label key resolved
    listen(UserFlatCatsMessage, data =>
        navigator.setFlatCategories(toNavigatorCategories(data.nodes)),
    );

    listen(CanCreateRoomMessage, data =>
        navigator.setCanCreateRoom(data.resultCode === 0, data.roomLimit),
    );

    listen(FlatCreatedMessage, data => {
        navigator.closeCreator();
        windows.hide('navigator');

        // our own brand new room: no door can stop us, so this skips roomEntry.visit
        room.enter(data.roomId);
    });

    // landing in a room dismisses the list that sent us there, bubble and all
    listen(RoomEntryInfoMessage, () => {
        navigator.closeInfoRoom();
        navigator.closeCreator();
        windows.hide('navigator');
    });
};
