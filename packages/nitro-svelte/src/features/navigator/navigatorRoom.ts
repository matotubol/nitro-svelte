import type {
    NavigatorActionAllowedType,
    NavigatorViewModeType,
    RoomDoorModeEnum,
    RoomTradeModeEnum,
} from '@nitrodevco/nitro-api';
import { RoomDoorModeEnum as DoorMode } from '@nitrodevco/nitro-api';
import type { INavigatorSearchResultBlock, IRoomInfo } from '@nitrodevco/nitro-packets';

import { config } from '#base/runtime/config/config.state.svelte';

/*
 * One room in a result list. App-local by contract: IRoomInfo is a wire shape and stops
 * at the handler, so this is what the state and the views actually read. It is also a
 * structural RoomEntryTarget, which is how a result row is handed straight to
 * roomEntry.visit() without core ever importing this feature.
 */
export type NavigatorRoom = {
    roomId: number;
    name: string;
    description: string;
    ownerId: number;
    ownerName: string;
    showOwner: boolean;
    doorMode: RoomDoorModeEnum;
    population: number;
    playersMax: number;
    tradeMode: RoomTradeModeEnum;
    ranking: number;
    tags: string[];
    officialPictureRef: string;
    groupId: number;
    groupName: string;
    groupBadgeCode: string;
    eventName: string;
    eventDescription: string;
    hasEvent: boolean;
};

/** The seam: called by the handler, never by a view. */
export const toNavigatorRoom = (info: IRoomInfo): NavigatorRoom => ({
    roomId: info.roomId,
    name: info.name,
    description: info.description,
    ownerId: info.ownerId,
    ownerName: info.ownerName,
    showOwner: info.showOwner,
    doorMode: info.doorMode,
    population: info.population,
    playersMax: info.playersMax,
    tradeMode: info.tradeType,
    ranking: info.ranking,
    tags: [...info.tags],
    officialPictureRef: info.officialRoomPicRef,
    groupId: info.groupId,
    groupName: info.groupName,
    groupBadgeCode: info.groupBadge,
    eventName: info.adName,
    eventDescription: info.adDescription,
    hasEvent: info.adExpiresIn > 0,
});

/*
 * One collapsible category of the results list — "My Rooms", "Popular Rooms", ... The
 * server decides the order and what each header may offer.
 */
export type NavigatorResultBlock = {
    searchCode: string;
    /** the hotel's own caption; empty means fall back to the search code's text key */
    title: string;
    actionAllowed: NavigatorActionAllowedType;
    forceClosed: boolean;
    viewMode: NavigatorViewModeType;
    rooms: NavigatorRoom[];
};

export const toNavigatorResultBlock = (
    block: INavigatorSearchResultBlock,
): NavigatorResultBlock => ({
    searchCode: block.searchCode,
    title: block.text,
    actionAllowed: block.actionAllowed,
    forceClosed: block.forceClosed,
    viewMode: block.viewMode,
    rooms: block.results.map(toNavigatorRoom),
});

/** `newnavigator_default_room` — the same 110x110 bitmap flash falls back to. */
export const NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER =
    '/assets/flash/navigator/default_room.png';

/** `RoomEntryUtils.getDoorModeIconAsset` — open doors get no marker at all. */
export const navigatorDoorModeIcon = (
    doorMode: RoomDoorModeEnum,
): string | undefined => {
    switch (doorMode) {
        case DoorMode.Locked:
            return 'icon-navigator-room-locked';
        case DoorMode.Password:
            return 'icon-navigator-room-password';
        case DoorMode.Invisible:
            return 'icon-navigator-room-invisible';
        default:
            return undefined;
    }
};

/*
 * `HabboWindowUtils.getUserCountColor` — the pill is tinted by how full the room is.
 * 80% and 50% return the same amber in the flash client.
 */
export const navigatorUserCountColor = (
    population: number,
    playersMax: number,
): string => {
    const percentage = playersMax > 0 ? (100 * population) / playersMax : 0;

    if (percentage >= 92) return '#c2332c';

    if (percentage >= 50) return '#ffb11b';

    if (population > 0) return '#63b162';

    return '#cbcac1';
};

/**
 * Official rooms carry their own art; everything else falls back to the shared
 * placeholder unless the hotel configures a per-room thumbnail endpoint.
 */
export const navigatorRoomThumbnailUrl = (room: NavigatorRoom): string => {
    if (room.officialPictureRef.length) return room.officialPictureRef;

    const template = config.getString('navigator.room.thumbnail.url');

    if (template) return template.replace('%roomId%', String(room.roomId));

    return NAVIGATOR_ROOM_THUMBNAIL_PLACEHOLDER;
};

/** Group badges only render once the hotel points `badge.asset.url` somewhere. */
export const navigatorGroupBadgeUrl = (badgeCode: string): string | undefined => {
    const template = config.getString('badge.asset.url');

    if (!badgeCode.length || !template) return undefined;

    return template.replace('%badgename%', badgeCode);
};

/** Floor plan thumbnails live next to the models the creator offers. */
export const navigatorRoomModelImageUrl = (name: string): string =>
    `/assets/flash/navigator/models/${name}.png`;
