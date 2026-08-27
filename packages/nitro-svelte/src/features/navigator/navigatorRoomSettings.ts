import type { RoomDoorModeEnum, RoomTradeModeEnum } from '@nitrodevco/nitro-api';
import type {
    RoomSettingsDataEventMessageType,
    SaveRoomSettingsComposerType,
} from '@nitrodevco/nitro-packets';

/*
 * Settings the form does not edit but must hand back verbatim: the save composer
 * replaces the whole record, so dropping them would silently reset the room's moderation
 * and chat rules. Typed off the composer so a new field there is a compile error here,
 * not a setting that quietly stops round-tripping.
 */
type UntouchedRoomSettings = Pick<
    SaveRoomSettingsComposerType,
    | 'wallThickness'
    | 'floorThickness'
    | 'whoCanMute'
    | 'whoCanKick'
    | 'whoCanBan'
    | 'chatMode'
    | 'chatBubbleSize'
    | 'chatScrollUpFrequency'
    | 'chatFullHearRange'
    | 'chatFloodSensitivity'
    | 'allowNavigatorDynCats'
>;

/** The owner's settings form, as the state holds it. */
export type NavigatorRoomSettings = {
    roomId: number;
    name: string;
    description: string;
    doorMode: RoomDoorModeEnum;
    categoryId: number;
    maxVisitors: number;
    maxVisitorsLimit: number;
    tags: string[];
    tradeMode: RoomTradeModeEnum;
    allowPets: boolean;
    allowFoodConsume: boolean;
    allowWalkThrough: boolean;
    hideWalls: boolean;
    untouched: UntouchedRoomSettings;
};

/** The seam: called by the handler, never by a view. */
export const toNavigatorRoomSettings = (
    data: RoomSettingsDataEventMessageType,
): NavigatorRoomSettings => ({
    roomId: data.roomId,
    name: data.name,
    description: data.description,
    doorMode: data.doorMode,
    categoryId: data.categoryId,
    maxVisitors: data.maxVisitors,
    maxVisitorsLimit: data.maxVisitorsLimit,
    tags: [...data.tags],
    tradeMode: data.tradeMode,
    allowPets: data.allowPets,
    allowFoodConsume: data.allowFoodConsume,
    allowWalkThrough: data.allowWalkThrough,
    hideWalls: data.hideWalls,
    untouched: {
        wallThickness: data.wallThickness,
        floorThickness: data.floorThickness,
        whoCanMute: data.moderationSettings.whoCanMute,
        whoCanKick: data.moderationSettings.whoCanKick,
        whoCanBan: data.moderationSettings.whoCanBan,
        chatMode: data.chatSettings.mode,
        chatBubbleSize: data.chatSettings.bubbleSize,
        chatScrollUpFrequency: data.chatSettings.scrollUpFrequency,
        chatFullHearRange: data.chatSettings.fullHearRange,
        chatFloodSensitivity: data.chatSettings.floodSensitivity,
        allowNavigatorDynCats: data.allowNavigatorDynCats,
    },
});

/** Server-side RoomSettingsErrorType codes worth a specific sentence. */
const ERROR_TEXTS: Record<number, [string, string]> = {
    2: ['navigator.roomsettings.error.owner', 'Only the room owner can change these settings'],
    4: ['navigator.roomsettings.error.visitors', 'That visitor limit is not allowed'],
    5: ['navigator.roomsettings.error.password', 'A password room needs a password'],
    6: ['navigator.roomsettings.error.category', 'That category cannot be used'],
    7: ['navigator.roomsettings.error.name', 'That room name cannot be used'],
    9: ['navigator.roomsettings.error.desc', 'That description cannot be used'],
    11: ['navigator.roomsettings.error.tags', 'Those tags cannot be used'],
    13: ['navigator.roomsettings.error.tags.length', 'A tag is too long'],
};

export const navigatorRoomSettingsErrorText = (code: number): [string, string] =>
    ERROR_TEXTS[code] ?? [
        'navigator.roomsettings.error.generic',
        'The settings could not be saved',
    ];
