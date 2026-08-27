import type { IObjectVisualizationData } from '@nitrodevco/nitro-api';
import { NitroLogger, RoomObjectLogicType, RoomObjectVisualizationType } from '@nitrodevco/nitro-api';

import type { RoomObjectLogicBase, RoomObjectSpriteVisualization } from '../../room/object';
import {
    AvatarLogic,
    AvatarVisualization,
    AvatarVisualizationData,
    FurnitureAchievementResolutionLogic,
    FurnitureAnimatedVisualization,
    FurnitureAnimatedVisualizationData,
    FurnitureAreaHideLogic,
    FurnitureBadgeDisplayLogic,
    FurnitureBadgeDisplayVisualization,
    FurnitureBBVisualization,
    FurnitureBottleVisualization,
    FurnitureBuilderPlaceholderVisualization,
    FurnitureChangeStateWhenStepOnLogic,
    FurnitureClothingChangeLogic,
    FurnitureCounterClockLogic,
    FurnitureCounterClockVisualization,
    FurnitureCrackableLogic,
    FurnitureCraftingGizmoLogic,
    FurnitureCreditLogic,
    FurnitureCuboidVisualization,
    FurnitureCuckooClockLogic,
    FurnitureCustomStackHeightLogic,
    FurnitureDiceLogic,
    FurnitureEcotronBoxLogic,
    FurnitureEditableInternalLinkLogic,
    FurnitureEditableRoomLinkLogic,
    FurnitureEffectBoxLogic,
    FurnitureExternalImageLogic,
    FurnitureExternalImageVisualization,
    FurnitureFireworksLogic,
    FurnitureFireworksVisualization,
    FurnitureFloorHoleLogic,
    FurnitureGiftWrappedFireworksVisualization,
    FurnitureGiftWrappedVisualization,
    FurnitureGroupForumTerminalLogic,
    FurnitureGuildCustomizedLogic,
    FurnitureGuildCustomizedVisualization,
    FurnitureGuildIsometricBadgeVisualization,
    FurnitureHabboWheelLogic,
    FurnitureHabboWheelVisualization,
    FurnitureHighScoreLogic,
    FurnitureHockeyScoreLogic,
    FurnitureHweenLovelockLogic,
    FurnitureIceStormLogic,
    FurnitureInternalLinkLogic,
    FurnitureIsometricBBVisualization,
    FurnitureJukeboxLogic,
    FurnitureLogic,
    FurnitureLoveLockLogic,
    FurnitureMannequinLogic,
    FurnitureMannequinVisualization,
    FurnitureMannequinVisualizationData,
    FurnitureMonsterplantSeedLogic,
    FurnitureMultiHeightLogic,
    FurnitureMultiStateLogic,
    FurnitureMysteryBoxLogic,
    FurnitureMysteryTrophyLogic,
    FurnitureOneWayDoorLogic,
    FurniturePartyBeamerVisualization,
    FurniturePetCustomizationLogic,
    FurniturePlaceholderLogic,
    FurniturePlanetSystemLogic,
    FurniturePlanetSystemVisualization,
    FurniturePosterVisualization,
    FurniturePresentLogic,
    FurniturePurchaseableClothingLogic,
    FurniturePushableLogic,
    FurnitureQueueTileVisualization,
    FurnitureRandomStateLogic,
    FurnitureRandomTeleportLogic,
    FurnitureRentableSpaceLogic,
    FurnitureResettingAnimatedVisualization,
    FurnitureRoomBackgroundColorLogic,
    FurnitureRoomBackgroundLogic,
    FurnitureRoomBackgroundVisualization,
    FurnitureRoomBillboardLogic,
    FurnitureRoomDimmerLogic,
    FurnitureScoreBoardVisualization,
    FurnitureScoreLogic,
    FurnitureSongDiskLogic,
    FurnitureSoundBlockLogic,
    FurnitureSoundBlockVisualization,
    FurnitureSoundMachineLogic,
    FurnitureStickieLogic,
    FurnitureStickieVisualization,
    FurnitureTrophyLogic,
    FurnitureValRandomizerVisualization,
    FurnitureVisualization,
    FurnitureVisualizationData,
    FurnitureVoteCounterLogic,
    FurnitureVoteCounterVisualization,
    FurnitureVoteMajorityLogic,
    FurnitureVoteMajorityVisualization,
    FurnitureWaterAreaVisualization,
    FurnitureWelcomeGiftLogic,
    FurnitureWindowLogic,
    FurnitureYoutubeLogic,
    FurnitureYoutubeVisualization,
    PetLogic,
    PetVisualization,
    PetVisualizationData,
    RoomLogic,
    SelectionArrowLogic,
    TileCursorLogic,
    TileCursorVisualization,
} from '../../room/object';

export type VisualizationClass = new () => RoomObjectSpriteVisualization;
export type VisualizationDataClass = new () => IObjectVisualizationData;
export type LogicClass = new () => RoomObjectLogicBase;

export type VisualizationEntry = { visualization: VisualizationClass; data: VisualizationDataClass };

const T = RoomObjectVisualizationType;
const L = RoomObjectLogicType;

// shared row + the loud fallback target of resolveVisualization
const FURNITURE_STATIC_ENTRY: VisualizationEntry = { visualization: FurnitureVisualization, data: FurnitureVisualizationData };

// Declarative replacement of RoomObjectVisualizationFactory's two switches. Every
// RoomObjectVisualizationType constant has an explicit row (completeness-tested);
// null = type exists but has no visualization class.
export const VISUALIZATION_REGISTRY: Readonly<Record<string, VisualizationEntry | null>> = {
    // room stand-in gets RoomLogic only; planes render via stage scene/PlaneNode+PlaneRasterizer
    [T.ROOM]: null,
    [T.TILE_CURSOR]: { visualization: TileCursorVisualization, data: FurnitureAnimatedVisualizationData },
    [T.USER]: { visualization: AvatarVisualization, data: AvatarVisualizationData },
    [T.BOT]: { visualization: AvatarVisualization, data: AvatarVisualizationData },
    [T.RENTABLE_BOT]: { visualization: AvatarVisualization, data: AvatarVisualizationData },
    [T.PET_ANIMATED]: { visualization: PetVisualization, data: PetVisualizationData },
    [T.FURNITURE_STATIC]: FURNITURE_STATIC_ENTRY,
    [T.FURNITURE_ANIMATED]: { visualization: FurnitureAnimatedVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_RESETTING_ANIMATED]: { visualization: FurnitureResettingAnimatedVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_BADGE_DISPLAY]: { visualization: FurnitureBadgeDisplayVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_BG]: { visualization: FurnitureRoomBackgroundVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_BB]: { visualization: FurnitureBBVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_ISOMETRIC_BB]: { visualization: FurnitureIsometricBBVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_BOTTLE]: { visualization: FurnitureBottleVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_BUILDER_PLACEHOLDER]: { visualization: FurnitureBuilderPlaceholderVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_COUNTER_CLOCK]: { visualization: FurnitureCounterClockVisualization, data: FurnitureAnimatedVisualizationData },
    // legacy data switch had no cuboid case; it fell to the FurnitureVisualizationData default
    [T.FURNITURE_CUBOID]: { visualization: FurnitureCuboidVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_EXTERNAL_IMAGE]: { visualization: FurnitureExternalImageVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_FIREWORKS]: { visualization: FurnitureFireworksVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_GIFT_WRAPPED_FIREWORKS]: { visualization: FurnitureGiftWrappedFireworksVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_GIFT_WRAPPED]: { visualization: FurnitureGiftWrappedVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_GUILD_CUSTOMIZED]: { visualization: FurnitureGuildCustomizedVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_GUILD_ISOMETRIC_BADGE]: { visualization: FurnitureGuildIsometricBadgeVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_HABBOWHEEL]: { visualization: FurnitureHabboWheelVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_MANNEQUIN]: { visualization: FurnitureMannequinVisualization, data: FurnitureMannequinVisualizationData },
    [T.FURNITURE_PARTY_BEAMER]: { visualization: FurniturePartyBeamerVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_PLANET_SYSTEM]: { visualization: FurniturePlanetSystemVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_POSTER]: { visualization: FurniturePosterVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_QUEUE_TILE]: { visualization: FurnitureQueueTileVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_SCORE_BOARD]: { visualization: FurnitureScoreBoardVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_SOUNDBLOCK]: { visualization: FurnitureSoundBlockVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_STICKIE]: { visualization: FurnitureStickieVisualization, data: FurnitureVisualizationData },
    [T.FURNITURE_VAL_RANDOMIZER]: { visualization: FurnitureValRandomizerVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_VOTE_COUNTER]: { visualization: FurnitureVoteCounterVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_VOTE_MAJORITY]: { visualization: FurnitureVoteMajorityVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_WATER_AREA]: { visualization: FurnitureWaterAreaVisualization, data: FurnitureAnimatedVisualizationData },
    [T.FURNITURE_YOUTUBE]: { visualization: FurnitureYoutubeVisualization, data: FurnitureAnimatedVisualizationData },
};

// Every RoomObjectLogicType constant mapped explicitly — incl. the 4 the legacy
// switch silently defaulted (vimeo, wildwest_wanted, game_snowball, game_snowsplash).
export const LOGIC_REGISTRY: Readonly<Record<string, LogicClass>> = {
    [L.ROOM]: RoomLogic,
    [L.TILE_CURSOR]: TileCursorLogic,
    [L.SELECTION_ARROW]: SelectionArrowLogic,
    [L.USER]: AvatarLogic,
    [L.BOT]: AvatarLogic,
    [L.RENTABLE_BOT]: AvatarLogic,
    [L.PET]: PetLogic,
    [L.FURNITURE_BASIC]: FurnitureLogic,
    [L.FURNITURE_BADGE_DISPLAY]: FurnitureBadgeDisplayLogic,
    [L.FURNITURE_CHANGE_STATE_WHEN_STEP_ON]: FurnitureChangeStateWhenStepOnLogic,
    [L.FURNITURE_COUNTER_CLOCK]: FurnitureCounterClockLogic,
    [L.FURNITURE_CRACKABLE]: FurnitureCrackableLogic,
    [L.FURNITURE_CREDIT]: FurnitureCreditLogic,
    [L.FURNITURE_CUSTOM_STACK_HEIGHT]: FurnitureCustomStackHeightLogic,
    [L.FURNITURE_DICE]: FurnitureDiceLogic,
    [L.FURNITURE_EDITABLE_INTERNAL_LINK]: FurnitureEditableInternalLinkLogic,
    [L.FURNITURE_EDITABLE_ROOM_LINK]: FurnitureEditableRoomLinkLogic,
    [L.FURNITURE_EXTERNAL_IMAGE_WALLITEM]: FurnitureExternalImageLogic,
    [L.FURNITURE_FIREWORKS]: FurnitureFireworksLogic,
    [L.FURNITURE_FLOOR_HOLE]: FurnitureFloorHoleLogic,
    [L.FURNITURE_GUILD_CUSTOMIZED]: FurnitureGuildCustomizedLogic,
    [L.FURNITURE_HIGH_SCORE]: FurnitureHighScoreLogic,
    [L.FURNITURE_HOCKEY_SCORE]: FurnitureHockeyScoreLogic,
    [L.FURNITURE_ES]: FurnitureIceStormLogic,
    [L.FURNITURE_MANNEQUIN]: FurnitureMannequinLogic,
    [L.FURNITURE_MULTIHEIGHT]: FurnitureMultiHeightLogic,
    [L.FURNITURE_MULTISTATE]: FurnitureMultiStateLogic,
    [L.FURNITURE_ONE_WAY_DOOR]: FurnitureOneWayDoorLogic,
    [L.FURNITURE_PET_CUSTOMIZATION]: FurniturePetCustomizationLogic,
    [L.FURNITURE_PRESENT]: FurniturePresentLogic,
    [L.FURNITURE_PURCHASABLE_CLOTHING]: FurniturePurchaseableClothingLogic,
    [L.FURNITURE_PUSHABLE]: FurniturePushableLogic,
    [L.FURNITURE_BACKGROUND_COLOR]: FurnitureRoomBackgroundColorLogic,
    [L.FURNITURE_BG]: FurnitureRoomBackgroundLogic,
    [L.FURNITURE_BB]: FurnitureRoomBillboardLogic,
    [L.FURNITURE_ROOMDIMMER]: FurnitureRoomDimmerLogic,
    [L.FURNITURE_SCORE]: FurnitureScoreLogic,
    [L.FURNITURE_SOUNDBLOCK]: FurnitureSoundBlockLogic,
    [L.FURNITURE_STICKIE]: FurnitureStickieLogic,
    [L.FURNITURE_TROPHY]: FurnitureTrophyLogic,
    [L.FURNITURE_VOTE_COUNTER]: FurnitureVoteCounterLogic,
    [L.FURNITURE_VOTE_MAJORITY]: FurnitureVoteMajorityLogic,
    [L.FURNITURE_WINDOW]: FurnitureWindowLogic,
    [L.FURNITURE_LOVELOCK]: FurnitureLoveLockLogic,
    [L.FURNITURE_YOUTUBE]: FurnitureYoutubeLogic,
    [L.FURNITURE_CRAFTING_GIZMO]: FurnitureCraftingGizmoLogic,
    [L.FURNITURE_RENTABLE_SPACE]: FurnitureRentableSpaceLogic,
    [L.FURNITURE_EFFECTBOX]: FurnitureEffectBoxLogic,
    [L.FURNITURE_MONSTERPLANT_SEED]: FurnitureMonsterplantSeedLogic,
    [L.FURNITURE_MYSTERYBOX]: FurnitureMysteryBoxLogic,
    [L.FURNITURE_MYSTERYTROPHY]: FurnitureMysteryTrophyLogic,
    [L.FURNITURE_RANDOM_TELEPORT]: FurnitureRandomTeleportLogic,
    [L.FURNITURE_CLOTHING_CHANGE]: FurnitureClothingChangeLogic,
    [L.FURNITURE_CUCKOO_CLOCK]: FurnitureCuckooClockLogic,
    [L.FURNITURE_ECOTRON_BOX]: FurnitureEcotronBoxLogic,
    [L.FURNITURE_GROUP_FORUM_TERMINAL]: FurnitureGroupForumTerminalLogic,
    [L.FURNITURE_HWEEN_LOVELOCK]: FurnitureHweenLovelockLogic,
    [L.FURNITURE_INTERNAL_LINK]: FurnitureInternalLinkLogic,
    [L.FURNITURE_JUKEBOX]: FurnitureJukeboxLogic,
    [L.FURNITURE_PLACEHOLDER]: FurniturePlaceholderLogic,
    [L.FURNITURE_PLANET_SYSTEM]: FurniturePlanetSystemLogic,
    [L.FURNITURE_RANDOMSTATE]: FurnitureRandomStateLogic,
    [L.FURNITURE_SONG_DISK]: FurnitureSongDiskLogic,
    [L.FURNITURE_SOUND_MACHINE]: FurnitureSoundMachineLogic,
    [L.FURNITURE_WELCOME_GIFT]: FurnitureWelcomeGiftLogic,
    [L.FURNITURE_ACHIEVEMENT_RESOLUTION]: FurnitureAchievementResolutionLogic,
    [L.FURNITURE_HABBOWHEEL]: FurnitureHabboWheelLogic,
    [L.FURNITURE_AREA_HIDE]: FurnitureAreaHideLogic,
    // formerly silent defaults; behavior unchanged, now visible in the table
    [L.FURNITURE_VIMEO]: FurnitureLogic,
    [L.FURNITURE_WILDWEST_WANTED]: FurnitureLogic,
    [L.GAME_SNOWBALL]: FurnitureLogic,
    [L.GAME_SNOWSPLASH]: FurnitureLogic,
};

// asset data can name a type the table doesn't know (or a null row like "room"
// that never legitimately resolves); fall back loudly, never silently
export const resolveVisualization = (type: string | undefined): VisualizationEntry => {
    const entry = type ? VISUALIZATION_REGISTRY[type] : undefined;

    if (entry) return entry;

    NitroLogger.warn(`RoomFactoryRegistry: no visualization for type "${type}", using furniture_static`);

    return FURNITURE_STATIC_ENTRY;
};

export const resolveLogic = (type: string | undefined): LogicClass => {
    const logic = type ? LOGIC_REGISTRY[type] : undefined;

    if (logic) return logic;

    NitroLogger.warn(`RoomFactoryRegistry: unknown logic type "${type}", using furniture_basic`);

    return FurnitureLogic;
};
