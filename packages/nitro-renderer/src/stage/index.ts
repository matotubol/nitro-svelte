// Public surface of the stage core; hosts import ONLY from here.
export { getRendererConfig, setRendererConfig } from './config/RendererConfig';
export type { StageConfig, StageInitOptions } from './config/StageConfig';
export type { IsoVec2, IsoVec3 } from './coords/IsoProjection';
export { IsoProjection } from './coords/IsoProjection';
export type { WallLocation, WallPosition } from './coords/WallProtocol';
export { WallProtocol } from './coords/WallProtocol';
export { GetNitroStage } from './GetNitroStage';
export type { AtlasClassStats, AtlasStats } from './gpu/AtlasArena';
export type { GpuService, GpuServiceStats } from './gpu/GpuService';
export type { TextureLease } from './gpu/TextureLease';
export type { MouseEventTypeValue } from './interaction/MouseEventType';
export { MouseEventType } from './interaction/MouseEventType';
export type { Picker } from './interaction/Picker';
export type {
    RoomPointerEvent,
    RoomPointerKind,
    RoomPointerModifiers,
    RoomPointerObject,
    RoomPointerTile,
    RoomPointerWall,
    RoomWheelEvent,
} from './interaction/PointerEvents';
export type {
    StackingHeightMap,
    StackingHeightUpdate,
} from './interaction/StackingHeightMap';
export type {
    PlacementOrigin,
    SurfacePointer,
    SurfaceResolver,
    TilePoint,
    WallPoint,
} from './interaction/SurfaceResolver';
export type { GpuStats, NitroStage, StageEventName } from './NitroStage';
export type { RoomCamera } from './room/RoomCamera';
export { ROOM_SCALE_ZOOMED_IN, ROOM_SCALE_ZOOMED_OUT } from './room/RoomCamera';
export type {
    RoomEventBus,
    RoomEventName,
    RoomEventPayloads,
    RoomObjectEventPayload,
    RoomObjectPlacedOnUserPayload,
    RoomObjectPlacedPayload,
} from './room/RoomEventBus';
export type { RoomObjectHandle, ScreenBounds } from './room/RoomObjectHandle';
export type { RoomObjectApi, RoomStage } from './room/RoomStage';
export { RoomSpecialIds } from './room/RoomStage';
export type { RoomUpdateFacade } from './room/RoomUpdateFacade';
export type { TileHighlight } from './room/TileHighlights';
export type {
    PreviewCreateOptions,
    PreviewerService,
    PreviewRoomHandle,
    PreviewScreenBounds,
} from './services/PreviewerService';
export type {
    PreviewAvatarAction,
    ProductPreviewContent,
} from './services/ProductPreview';
export { ProductPreview } from './services/ProductPreview';
export type {
    SnapshotImage,
    SnapshotRequest,
    SnapshotService,
} from './services/SnapshotService';
