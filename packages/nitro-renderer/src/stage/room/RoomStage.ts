import type {
    IEventDispatcher,
    IGraphicAssetCollection,
    IObjectData,
    IRoomEventHandler,
    IRoomObject,
    IRoomObjectController,
    IRoomObjectEvent,
    IRoomObjectSpriteVisualization,
    IRoomSpriteMouseEvent,
    IVector3D,
    ObjectDataFlagsEnum,
    RoomObjectTileMouseEvent,
    RoomObjectWallMouseEvent,
} from '@nitrodevco/nitro-api';
import {
    EventDispatcher,
    FurnitureUsagePolicyEnum,
    GetObjectDataForFlags,
    LegacyDataType,
    NitroLogger,
    RoomContentLoadedEvent,
    RoomObjectCategoryEnum,
    RoomObjectLogicType,
    RoomObjectUserType,
    RoomObjectUserTypeName,
    RoomObjectUserTypeUtils,
    RoomObjectVariableEnum,
    ToInt32,
    Vector3d,
    WiredEasing,
} from '@nitrodevco/nitro-api';
import type { Renderer, Texture } from 'pixi.js';
import { Culler } from 'pixi.js';

import { GetRoomContentLoader } from '../../room/GetRoomContentLoader';
import {
    ObjectAvatarCarryObjectUpdateMessage,
    ObjectAvatarChatUpdateMessage,
    ObjectAvatarDanceUpdateMessage,
    ObjectAvatarDirectionUpdateMessage,
    ObjectAvatarEffectUpdateMessage,
    ObjectAvatarExperienceUpdateMessage,
    ObjectAvatarExpressionUpdateMessage,
    ObjectAvatarFigureUpdateMessage,
    ObjectAvatarFlatControlUpdateMessage,
    ObjectAvatarGestureUpdateMessage,
    ObjectAvatarGuideStatusUpdateMessage,
    ObjectAvatarMutedUpdateMessage,
    ObjectAvatarOwnMessage,
    ObjectAvatarPetGestureUpdateMessage,
    ObjectAvatarPlayerValueUpdateMessage,
    ObjectAvatarPlayingGameUpdateMessage,
    ObjectAvatarPostureUpdateMessage,
    ObjectAvatarSignUpdateMessage,
    ObjectAvatarSleepUpdateMessage,
    ObjectAvatarTypingUpdateMessage,
    ObjectAvatarUpdateMessage,
    ObjectAvatarUseObjectUpdateMessage,
    ObjectDataUpdateMessage,
    ObjectHeightUpdateMessage,
    ObjectItemDataUpdateMessage,
    ObjectMoveUpdateMessage,
    ObjectStateUpdateMessage,
    ObjectTileCursorUpdateMessage,
    RoomObjectUpdateMessage,
} from '../../room/messages';
import { RoomObject } from '../../room/object';
import { PlaneKind } from '../../room/object/PlaneKind';
import type { RoomMapData } from '../../room/object/RoomMapData';
import { RoomPlaneParser } from '../../room/object/RoomPlaneParser';
import { GetTickerTime } from '../../utils';
import type { DynamicAssetCollection } from '../adapters/DynamicTextureRegistry';
import { DynamicTextureRegistry } from '../adapters/DynamicTextureRegistry';
import { getRendererConfig } from '../config/RendererConfig';
import { IsoProjection, type IsoVec2, type IsoVec3 } from '../coords/IsoProjection';
import { WallProtocol } from '../coords/WallProtocol';
import { FrameClock } from '../frame/FrameClock';
import type { FrameDriver, FrameHook } from '../frame/FrameDriver';
import { AlphaHitmapCache } from '../gpu/AlphaHitmapCache';
import type { GpuService } from '../gpu/GpuService';
import { CoordResolver } from '../interaction/CoordResolver';
import { Picker } from '../interaction/Picker';
import type { PlacementOrigin, SurfacePointer } from '../interaction/SurfaceResolver';
import { snapToTile, SurfaceResolver } from '../interaction/SurfaceResolver';
import { objectDepthKey } from '../scene/DepthKey';
import { setHitRef } from '../scene/HitRef';
import { landscapeAnimationTime } from '../scene/LandscapeAnimation';
import { ObjectNode } from '../scene/ObjectNode';
import { PlaneMaterialAdapter } from '../scene/PlaneMaterialAdapter';
import { PlaneNode } from '../scene/PlaneNode';
import { GpuPlaneRasterBackend, PlaneRasterizer } from '../scene/PlaneRasterizer';
import { SceneRoot } from '../scene/SceneRoot';
import { RoomCamera } from './RoomCamera';
import { registerRoomBadgeAssets } from './roomBadgeAssets';
import {
    resolveObjectEventKind,
    RoomEventBus,
    type RoomEventPayloads,
} from './RoomEventBus';
import { resolveLogic, resolveVisualization } from './RoomFactoryRegistry';
import { RoomObjectHandle } from './RoomObjectHandle';
import type { RoomObjectEntry } from './RoomObjectRegistry';
import { RoomObjectRegistry } from './RoomObjectRegistry';
import { RoomUpdateFacade } from './RoomUpdateFacade';
import { StageGeometry } from './StageGeometry';
import type { TileHighlight } from './TileHighlights';
import { TileHighlightSet } from './TileHighlights';
import { VisualDataCache } from './VisualDataCache';

// legacy RoomVisualization shading + depth constants
const FLOOR_COLOR = 0xffffff;
const FLOOR_COLOR_LEFT = 0xdddddd;
const FLOOR_COLOR_RIGHT = 0xbbbbbb;
const WALL_COLOR_TOP = 0xffffff;
const WALL_COLOR_SIDE = 0xcccccc;
const WALL_COLOR_BOTTOM = 0x999999;
const WALL_COLOR_BORDER = 0x999999;
const LANDSCAPE_COLOR_TOP = 0xffffff;
const LANDSCAPE_COLOR_SIDE = 0xcccccc;
const LANDSCAPE_COLOR_BOTTOM = 0x999999;
const ROOM_DEPTH_OFFSET = 1000;
const FLOOR_RELATIVE_DEPTH = ROOM_DEPTH_OFFSET + 0.1;
const WALL_RELATIVE_DEPTH = ROOM_DEPTH_OFFSET + 0.5;

const DEFAULT_FLOOR_TYPE = '111';
const DEFAULT_WALL_TYPE = '201';
const DEFAULT_LANDSCAPE_TYPE = '1';

// legacy Room statics (ROOM replaces Room.ROOM_OBJECT_ID)
export const RoomSpecialIds = {
    ROOM: -1,
    CURSOR: -2,
    ARROW: -3,
    /** the editor's lit tiles count down from here, one cursor-shaped object each (D-E41) */
    TILE_HIGHLIGHT_FIRST: -100,
} as const;

const CURSOR_OBJECT_TYPE = 'tile_cursor';
const ARROW_OBJECT_TYPE = 'selection_arrow';

// legacy Room.update category order for logic ticks
const LOGIC_CATEGORIES: RoomObjectCategoryEnum[] = [
    RoomObjectCategoryEnum.Floor,
    RoomObjectCategoryEnum.Wall,
    RoomObjectCategoryEnum.Unit,
    RoomObjectCategoryEnum.Cursor,
    RoomObjectCategoryEnum.Room,
];

// 40ms/frame budget for re-initializing objects when a content type's assets land
const CONTENT_PROCESS_BUDGET_MS = 40;

// re-requests per content type after a failed download, on top of the loader's own
// per-request fetch retries; past this the type's objects stay placeholders
const CONTENT_RETRY_LIMIT = 3;

export type RoomStageDeps = {
    gpu: GpuService;
    driver: FrameDriver;
    badgeImageUrl?: string;
    groupBadgeSource?: (code: string) => Promise<HTMLCanvasElement | undefined>;
    // registry callback: remove from the room map and detach from the stage root
    unregister: (room: RoomStage) => void;
};

type MaskDef = { type: string; location: IVector3D; category: string };

// logic classes talk to this; dispatched events land on the room bus as typed
// kinds (event class -> kind via the RoomEventBus bridge map)
class StageRoomEventHandler implements IRoomEventHandler {
    private _dispatcher: IEventDispatcher;
    private _bus: RoomEventBus;
    private _objectEventHandler: ((event: IRoomObjectEvent) => void) | undefined =
        undefined;
    private _mouseHandler:
        ((event: IRoomSpriteMouseEvent, object: IRoomObject) => void) | undefined =
        undefined;

    constructor(dispatcher: IEventDispatcher, bus: RoomEventBus) {
        this._dispatcher = dispatcher;
        this._bus = bus;
    }

    public handleRoomObjectEvent(event: IRoomObjectEvent): void {
        if (this._objectEventHandler) return this._objectEventHandler(event);

        const kind = resolveObjectEventKind(event);

        // every dispatched class has a kind; an unmapped one is a wiring bug
        if (!kind)
            return NitroLogger.log(
                `Unbridged room object event: ${event.constructor.name}`,
            );

        this._bus.emit(kind, event as RoomEventPayloads[typeof kind]);
    }

    public handleRoomCanvasMouseEvent(
        event: IRoomSpriteMouseEvent,
        object: IRoomObject,
    ): void {
        if (this._mouseHandler) return this._mouseHandler(event, object);

        this._bus.emit('canvas-mouse', { event, object });
    }

    // IRoomEventHandler override hooks; unset, the typed bus bridge above runs
    public setRoomObjectEventHandler(
        handler: ((event: IRoomObjectEvent) => void) | undefined,
    ): void {
        this._objectEventHandler = handler;
    }

    public setRoomCanvasMouseHandler(
        handler:
            ((event: IRoomSpriteMouseEvent, object: IRoomObject) => void) | undefined,
    ): void {
        this._mouseHandler = handler;
    }

    public get eventDispatcher(): IEventDispatcher {
        return this._dispatcher;
    }
}

// public read surface over the object registry; hosts only ever see handles
export type RoomObjectApi = {
    get(
        category: RoomObjectCategoryEnum,
        objectId: number,
    ): RoomObjectHandle | undefined;
    all(): RoomObjectHandle[];
    categoryForObject(object: IRoomObject): RoomObjectCategoryEnum;
};

// Per-room stage handle (M2 scope): floor plan -> planes, furniture objects with
// content pipeline + retained nodes, camera, verbs, events.
export class RoomStage {
    public readonly id: number;
    public readonly events = new RoomEventBus();
    public readonly camera: RoomCamera;
    public readonly update: RoomUpdateFacade;
    public readonly scene = new SceneRoot();
    public readonly objects: RoomObjectApi;

    private _deps: RoomStageDeps;
    private _adapter = new PlaneMaterialAdapter();
    private _pausedLandscapeTime: number | null = null;
    private _rasterizer: PlaneRasterizer;
    private _planeParser = new RoomPlaneParser();
    private _planes: PlaneNode[] = [];
    // folded into every plane's raster signature; bumping invalidates all rasters
    private _rasterGeneration = 0;
    // signature checks build strings per plane; when idle they run at the animation
    // cadence — geometry moves, explicit invalidations and in-flight jobs bypass the gate
    private _rasterSyncAt = Number.NEGATIVE_INFINITY;
    private _rasterSyncGeometryId = -1;
    private _rasterCatchUp = true;
    private _sceneProjections = new Map<number, IsoProjection>();
    private _visualsHook: FrameHook;
    private _ingestHook: FrameHook;
    private _logicHook: FrameHook;
    private _disposed = false;

    private _scale = 64;
    private _worldType = '';
    private _entryTile: { x: number; y: number; dir: number } | undefined = undefined;
    private _mapData: RoomMapData | undefined = undefined;
    private _wallProtocol: WallProtocol | undefined = undefined;
    private _floorType = DEFAULT_FLOOR_TYPE;
    private _wallType = DEFAULT_WALL_TYPE;
    private _landscapeType = DEFAULT_LANDSCAPE_TYPE;
    // seeded with the plane parser's own defaults, which is what the initial build
    // uses. A NaN sentinel here made the FIRST RoomVisualizationSettings of every
    // room compare as a change — it lands after FloorHeightMap, so every room entry
    // tore down the planes it had just built and destroyed their texture leases
    // while pixi still had them bound (~25 BindGroup warnings). The wire sends
    // 2^0 = 1 for normal thickness, so the common case is now genuinely a no-op.
    private _floorThickness = 1;
    private _wallThickness = 1;
    private _typeVisibility: Record<number, boolean> = {
        [PlaneKind.UNDEFINED]: false,
        [PlaneKind.FLOOR]: true,
        [PlaneKind.WALL]: true,
        [PlaneKind.LANDSCAPE]: true,
    };
    private _bgColor = 0xffffff;
    private _bgColorOnly = true;
    private _cameraTarget: IsoVec3 | undefined = undefined;
    // px of the canvas's bottom edge covered by UI: auto-centring keeps the target above it
    private _doors: { x: number; y: number; z: number; dir: number }[] = [];
    private _point: IsoVec2 = { x: 0, y: 0 };

    // M2: object registry + content pipeline
    private _geometry: StageGeometry;
    private _dispatcher: IEventDispatcher = new EventDispatcher();
    private _eventHandler: StageRoomEventHandler;
    private _registry = new RoomObjectRegistry();
    private _tileHighlights = new TileHighlightSet(RoomSpecialIds.TILE_HIGHLIGHT_FIRST);
    private _visualCache = new VisualDataCache();
    private _dynamicTextures: DynamicTextureRegistry;
    private _pendingContentTypes: string[] = [];
    private _contentRetryCounts = new Map<string, number>();
    private _skipContentProcessing = false;
    private _doorMasks: MaskDef[] = [];
    private _furniMasks = new Map<string, MaskDef>();
    private _depthDirty = false;
    private _scratch: IsoVec3 = { x: 0, y: 0, z: 0 };
    // per-tick copy of visualStamp (counters settled); render + cull gates key off it
    private _frameStamp = NaN;
    private _cullStamp = NaN;
    private _cullScreenW = -1;
    private _cullScreenH = -1;
    private _culledObjects = false;

    // M4: pointer pipeline + the room stand-in object (RoomLogic resolves plane hits)
    private _resolver: CoordResolver;
    private _hitmaps: AlphaHitmapCache;
    private _picker: Picker;
    private _roomObject: IRoomObjectController | undefined = undefined;

    // R1: furni-surface + placement geometry, and the stacking grid it validates against
    private _surfaces = new SurfaceResolver(() => this._scale);

    constructor(roomId: number, deps: RoomStageDeps) {
        this.id = roomId;
        this._deps = deps;
        this._rasterizer = new PlaneRasterizer(
            deps.driver.raster,
            new GpuPlaneRasterBackend(
                deps.gpu,
                this._adapter,
                () => this.landscapeTime,
            ),
            (node, scale) => this.planeExternals(node, scale),
        );
        this._dynamicTextures = new DynamicTextureRegistry(deps.gpu);
        if (deps.badgeImageUrl || deps.groupBadgeSource)
            registerRoomBadgeAssets(
                this.events,
                this._registry,
                deps.badgeImageUrl,
                undefined,
                undefined,
                deps.groupBadgeSource,
            );
        this._geometry = new StageGeometry(
            () => this.sceneProjection(this._scale),
            () => this._scale,
        );
        this._eventHandler = new StageRoomEventHandler(this._dispatcher, this.events);
        this._resolver = new CoordResolver(
            () => this.sceneProjection(this._scale),
            () => this._planes,
        );
        this._hitmaps = new AlphaHitmapCache(() => this._deps.gpu.renderer);
        this.camera = new RoomCamera({
            getScale: () => this._scale,
            setScale: scale => this.setScale(scale),
            getOffset: () => ({
                x: this.scene.cameraOffsetX,
                y: this.scene.cameraOffsetY,
            }),
            setOffset: (x, y) => {
                this._cameraTarget = undefined;

                this.scene.setCameraOffset(x, y);
            },
            centerOnTile: (x, y, z) => this.centerOnTile(x, y, z),
            getTarget: () =>
                this._cameraTarget ? { ...this._cameraTarget } : undefined,
            getViewport: () => {
                const renderer = this._deps.gpu.renderer;

                return renderer
                    ? { width: renderer.screen.width, height: renderer.screen.height }
                    : undefined;
            },
            screenToTile: (projX, projY) => this._resolver.screenToTile(projX, projY),
            tileToScreen: (x, y, z) => {
                this.sceneProjection(this._scale).getScreenPoint(x, y, z, this._point);

                return { x: this._point.x, y: this._point.y };
            },
        });
        this.update = new RoomUpdateFacade(this);
        this.objects = {
            get: (category, objectId) => this._registry.get(category, objectId)?.handle,
            all: () => [...this._registry.all()].map(entry => entry.handle),
            categoryForObject: object =>
                this._registry.categoryForObject(object) ??
                RoomObjectCategoryEnum.Minimum,
        };

        // content-ready swaps buffer through the room's own dispatcher
        const onContentLoaded = (event: RoomContentLoadedEvent) => {
            if (this._pendingContentTypes.indexOf(event.contentType) >= 0) return;

            this._pendingContentTypes.push(event.contentType);
        };

        this._dispatcher.addEventListener<RoomContentLoadedEvent>(
            RoomContentLoadedEvent.RCLE_SUCCESS,
            onContentLoaded,
        );
        this._dispatcher.addEventListener<RoomContentLoadedEvent>(
            RoomContentLoadedEvent.RCLE_FAILURE,
            onContentLoaded,
        );
        this._dispatcher.addEventListener<RoomContentLoadedEvent>(
            RoomContentLoadedEvent.RCLE_CANCEL,
            onContentLoaded,
        );

        this._picker = new Picker({
            roomId,
            scene: this.scene,
            events: this.events,
            eventHandler: this._eventHandler,
            camera: this.camera,
            hitmaps: this._hitmaps,
            isComposedAvatarTexture: texture => deps.gpu.isAtlasSlot(texture),
            resolver: this._resolver,
            getRoomObject: () => this._roomObject,
            layerChildren: () => this.scene.depthLayer.renderLayerChildren,
            frameStamp: () => this._frameStamp,
        });
        this._picker.attach(this.scene.container);

        this._ingestHook = () => this.onIngestFrame();
        this._logicHook = clock => this.onLogicFrame(clock);
        this._visualsHook = clock => this.onVisualsFrame(clock);

        deps.driver.ingestHooks.push(this._ingestHook);
        deps.driver.logicHooks.push(this._logicHook);
        deps.driver.visualHooks.push(this._visualsHook);
    }

    public get disposed(): boolean {
        return this._disposed;
    }

    public get wallProtocol(): WallProtocol | undefined {
        return this._wallProtocol;
    }

    public get geometry(): StageGeometry {
        return this._geometry;
    }

    /** Server-supplied world/model name; the floor plan supplies the actual geometry. */
    public get worldType(): string {
        return this._worldType;
    }

    public setWorldType(worldType: string): void {
        this._worldType = worldType;
    }

    // forwards logic/canvas mouse events onto the room event bus
    public get eventHandler(): IRoomEventHandler {
        return this._eventHandler;
    }

    // host policy gates drag behavior (isPlayingGame / isDecorating) through this
    public get pointer(): Picker {
        return this._picker;
    }

    // click-to-surface, placement validity and the stacking grid; every question the
    // client used to answer with its own iso math lives behind this
    public get surfaces(): SurfaceResolver {
        return this._surfaces;
    }

    // device restore / gpu validation error: drop stale leases and bump the raster
    // generation — a plane-signature input, so every plane re-rasters
    public invalidateGpu(): void {
        this._rasterGeneration++;
        this._rasterCatchUp = true;

        for (const plane of this._planes) plane.releaseGpu();
    }

    // cheap change stamp for the previewer's dirty throttle: moves whenever any
    // object's location/sprites, a plane raster/visibility, or the camera changed
    public visualStamp(): number {
        let stamp = this._geometry.updateId * 31;
        let index = 0;

        for (const entry of this._registry.all()) {
            const visualization = entry.object.visualization as
                IRoomObjectSpriteVisualization | undefined;

            index++;

            stamp +=
                index * 131 +
                entry.object.updateCounter +
                (visualization?.updateSpriteCounter ?? 0);
        }

        for (const plane of this._planes)
            stamp +=
                plane.sprite.texture.uid +
                (plane.sprite.visible ? 1 : 0) +
                plane.sprite.tint;

        const world = this.scene.world;

        return (
            stamp +
            this.scene.backgroundStamp +
            world.position.x * 7 +
            world.position.y * 13 +
            world.scale.x * 1000
        );
    }

    // this tick's visualStamp, captured after the visuals phase settled the counters
    public get frameStamp(): number {
        return this._frameStamp;
    }

    // dev displayed-probe walk (TextureDeathAudit): names the owner of a sprite
    // record or plane sprite still referencing a texture that is being destroyed —
    // matched by source so a different Texture wrapper over the dying source hits.
    //
    // The source match is disabled in exactly one case: when the DYING texture is an
    // atlas slot. Its source is a page shared with ~315 other live avatar frames, so
    // matching by source would name the first avatar on the page as the owner of every
    // one of them — a confidently wrong answer, from the one diagnostic whose entire job
    // is naming the right owner, in exactly the moment it is read. A slot carries its own
    // Texture identity and is matched by that alone.
    //
    // The dying texture being a PAGE is the opposite case and MUST keep the source
    // match: `AtlasArena`'s failed-clear path destroys a page, and every slot displayed
    // on it dies with it, so a held slot is a true owner there. Testing the HELD side for
    // the brand as well (which is what this did) inverted that one reachable answer into
    // "nobody is displaying this page" while every avatar on it was.
    public findDisplayedTexture(texture: Texture): string | undefined {
        const bySource = (held: Texture): boolean =>
            held.source === texture.source && !this._deps.gpu.isAtlasSlot(texture);

        for (const entry of this._registry.all()) {
            const visualization = entry.object.visualization as
                IRoomObjectSpriteVisualization | undefined;

            if (!visualization?.sprites) continue;

            for (const record of visualization.sprites) {
                const held = record.texture;

                if (!held) continue;

                if (held === texture || bySource(held))
                    return `${entry.object.type}#${entry.object.id} sprite '${record.name}'`;
            }
        }

        for (let i = 0; i < this._planes.length; i++) {
            const held = this._planes[i].sprite.texture;

            if (held === texture || bySource(held)) return `plane#${i}`;
        }

        return undefined;
    }

    // ordered teardown: unregister -> detach scene -> dispose CPU state -> release leases
    public dispose(): void {
        if (this._disposed) return;

        this._disposed = true;

        this._deps.unregister(this);

        this.removeHook(this._deps.driver.ingestHooks, this._ingestHook);
        this.removeHook(this._deps.driver.logicHooks, this._logicHook);
        this.removeHook(this._deps.driver.visualHooks, this._visualsHook);

        this._picker.detach();
        this._roomObject = undefined;

        this.scene.container.removeFromParent();

        for (const entry of this._registry.drain()) this.disposeEntry(entry);

        this._tileHighlights.clear();

        for (const plane of this._planes) plane.dispose(this._deps.gpu);

        this._planes = [];
        this._pendingContentTypes = [];
        this._contentRetryCounts.clear();
        this._furniMasks.clear();
        this._doorMasks = [];

        this._visualCache.dispose();
        this._dynamicTextures.dispose();
        this._deps.gpu.reclaimTree(this.scene.container);
        this.events.clear();
        // the content loader's in-flight download promise may still dispatch into this
        // dispatcher after settle; an empty listener map makes the retained shell inert
        this._dispatcher.dispose();
    }

    /**
     * Lights a set of tiles for the editor (D-E41), replacing whatever was lit before; an
     * empty list clears. Each tile is a tile-cursor object of its own, sat on the floor at
     * the tile's height and tinted through the same highlight the furniture carries, so it
     * pulses, holds steady or focuses exactly as a picked chair does. The cursor asset
     * ignores the mouse, so a lit tile is still the floor to click.
     */
    public setTileHighlights(tiles: readonly TileHighlight[]): void {
        if (this._disposed) return;

        const plan = this._tileHighlights.plan(tiles);

        for (const id of plan.removed)
            this.removeObject(id, RoomObjectCategoryEnum.Cursor, true);

        for (const entry of plan.changed) {
            this.getObject(entry.id, RoomObjectCategoryEnum.Cursor)?.model.setValue(
                RoomObjectVariableEnum.ObjectHighlight,
                entry.level,
            );
        }

        for (const entry of plan.added) {
            const object = this.createRoomObjectAndInitialize(
                entry.id,
                CURSOR_OBJECT_TYPE,
                RoomObjectCategoryEnum.Cursor,
            );

            if (!object) {
                this._tileHighlights.forget(entry.id);

                continue;
            }

            const z = this._wallProtocol?.getHeight(entry.x, entry.y) ?? 0;

            object.processUpdateMessage(
                new ObjectTileCursorUpdateMessage(
                    new Vector3d(entry.x, entry.y, z),
                    0,
                    true,
                    0,
                ),
            );
            object.model.setValue(RoomObjectVariableEnum.ObjectHighlight, entry.level);
        }
    }

    // full port of the legacy react parseMapData: model string -> parser -> planes
    public parseFloorPlan(modelData: string, fixedWallsHeight: number): void {
        if (this._disposed) return;

        const model = modelData.split('\r');

        let height = model.length;

        // legacy FloorHeightMapMessageParser drops a single trailing empty row
        if (height > 0 && model[height - 1] === '') height -= 1;

        let width = 0;

        for (let y = 0; y < height; y++) {
            if (model[y].length > width) width = model[y].length;
        }

        const heightMap: number[][] = [];

        for (let y = 0; y < height; y++) {
            const heights: number[] = [];

            for (let x = 0; x < width; x++) heights.push(RoomPlaneParser.TILE_BLOCKED);

            heightMap.push(heights);
        }

        for (let y = 0; y < height; y++) {
            const text = model[y];

            for (let x = 0; x < text.length; x++) {
                const char = text.charAt(x);

                heightMap[y][x] =
                    char === 'x' || char === 'X'
                        ? RoomPlaneParser.TILE_BLOCKED
                        : parseInt(char, 36);
            }
        }

        let doorX = -1;
        let doorY = -1;
        let doorZ = 0;
        let doorRot = 0;

        const parser = this._planeParser;

        parser.initializeTileMap(width, height);

        const entryTile = this._entryTile;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const tileHeight = heightMap[y]?.[x] ?? RoomPlaneParser.TILE_BLOCKED;

                if (
                    ((y > 0 && y < height - 1) || (x > 0 && x < width - 1)) &&
                    tileHeight !== RoomPlaneParser.TILE_BLOCKED &&
                    (!entryTile || (x === entryTile.x && y === entryTile.y))
                ) {
                    if (
                        (heightMap[y - 1]?.[x] ?? RoomPlaneParser.TILE_BLOCKED) ===
                            RoomPlaneParser.TILE_BLOCKED &&
                        (heightMap[y]?.[x - 1] ?? RoomPlaneParser.TILE_BLOCKED) ===
                            RoomPlaneParser.TILE_BLOCKED &&
                        (heightMap[y + 1]?.[x] ?? RoomPlaneParser.TILE_BLOCKED) ===
                            RoomPlaneParser.TILE_BLOCKED
                    ) {
                        doorX = x + 0.5;
                        doorY = y;
                        doorZ = tileHeight;
                        doorRot = 90;
                    }

                    if (
                        (heightMap[y - 1]?.[x] ?? RoomPlaneParser.TILE_BLOCKED) ===
                            RoomPlaneParser.TILE_BLOCKED &&
                        (heightMap[y]?.[x - 1] ?? RoomPlaneParser.TILE_BLOCKED) ===
                            RoomPlaneParser.TILE_BLOCKED &&
                        (heightMap[y]?.[x + 1] ?? RoomPlaneParser.TILE_BLOCKED) ===
                            RoomPlaneParser.TILE_BLOCKED
                    ) {
                        doorX = x;
                        doorY = y + 0.5;
                        doorZ = tileHeight;
                        doorRot = 180;
                    }
                }

                parser.setTileHeight(x, y, tileHeight);
            }
        }

        parser.setTileHeight(Math.floor(doorX), Math.floor(doorY), doorZ);
        parser.initializeFromTileData(fixedWallsHeight);
        parser.setTileHeight(
            Math.floor(doorX),
            Math.floor(doorY),
            doorZ + parser.wallHeight,
        );

        const wallProtocol = new WallProtocol();

        wallProtocol.scale = 64;
        wallProtocol.initialize(width, height, parser.floorHeight);

        for (let y = height - 1; y >= 0; y--) {
            for (let x = width - 1; x >= 0; x--)
                wallProtocol.setHeight(x, y, parser.getTileHeight(x, y));
        }

        const mapData = parser.getMapData();

        mapData.doors.push({ x: doorX, y: doorY, z: doorZ, dir: doorRot });

        this._mapData = mapData;
        this._wallProtocol = wallProtocol;

        this.createRoomObject();
        this.createSpecialObjects();
        this.rebuildPlanes();
    }

    // the room stand-in: kept RoomLogic resolves plane hits into tile/wall mouse events
    private createRoomObject(): void {
        const mapData = this._mapData;

        if (!mapData) return;

        if (this._registry.get(RoomObjectCategoryEnum.Room, RoomSpecialIds.ROOM)) {
            this.removeObject(RoomSpecialIds.ROOM, RoomObjectCategoryEnum.Room, true);
        }

        const object = new RoomObject(RoomSpecialIds.ROOM, 1, 'room');
        const logic = new (resolveLogic(RoomObjectLogicType.ROOM))();

        logic.eventHandler = this._eventHandler;

        object.setLogic(logic);
        logic.initialize(mapData);

        // legacy applyRoomMap camera bounds; the host camera reads them off the handle
        object.model.setValue(RoomObjectVariableEnum.RoomMinX, mapData.dimensions.minX);
        object.model.setValue(RoomObjectVariableEnum.RoomMaxX, mapData.dimensions.maxX);
        object.model.setValue(RoomObjectVariableEnum.RoomMinY, mapData.dimensions.minY);
        object.model.setValue(RoomObjectVariableEnum.RoomMaxY, mapData.dimensions.maxY);

        const node = new ObjectNode(this.scene.depthLayer);

        node.owner = { object, category: RoomObjectCategoryEnum.Room };

        this.scene.objectLayer.addChild(node.container);

        const handle = new RoomObjectHandle(object, node, RoomObjectCategoryEnum.Room, {
            toCanvas: (x, y) => ({
                x: x + this.scene.cameraOffsetX,
                y: y + this.scene.cameraOffsetY,
            }),
        });

        this._registry.add({
            object,
            node,
            category: RoomObjectCategoryEnum.Room,
            assetShim: null,
            handle,
        });

        object.isReady = true;
        this._roomObject = object;
    }

    // legacy applyRoomMap tail: cursor (+ optional arrow) exist from room init on,
    // hidden by their logic's initial state; M4 mouse events drive visibility
    private createSpecialObjects(): void {
        this.createRoomObjectAndInitialize(
            RoomSpecialIds.CURSOR,
            CURSOR_OBJECT_TYPE,
            RoomObjectCategoryEnum.Cursor,
        );

        if (getRendererConfig<boolean>('renderer.avatarArrowEnabled') ?? false) {
            this.createRoomObjectAndInitialize(
                RoomSpecialIds.ARROW,
                ARROW_OBJECT_TYPE,
                RoomObjectCategoryEnum.Cursor,
            );
        }
    }

    public setEntryTile(x: number, y: number, dir: number): void {
        this._entryTile = { x, y, dir };
    }

    public get planeTypes(): { floor: string; wall: string; landscape: string } {
        return {
            floor: this._floorType,
            wall: this._wallType,
            landscape: this._landscapeType,
        };
    }

    public setPlaneTypes(
        floorType: string | undefined,
        wallType: string | undefined,
        landscapeType: string | undefined,
    ): void {
        if (floorType && floorType.length) this._floorType = floorType;
        if (wallType && wallType.length) this._wallType = wallType;
        if (landscapeType && landscapeType.length) this._landscapeType = landscapeType;

        // the id is a raster-signature input; a real change re-rasters by itself
        for (const plane of this._planes) plane.id = this.planeIdForType(plane.type);

        this._rasterCatchUp = true;
    }

    // legacy wire semantics: walls-hidden also hides landscapes
    public setPlaneVisibility(
        wallsVisible: boolean,
        floorVisible: boolean = true,
    ): void {
        this._typeVisibility[PlaneKind.WALL] = wallsVisible;
        this._typeVisibility[PlaneKind.LANDSCAPE] = wallsVisible;
        this._typeVisibility[PlaneKind.FLOOR] = floorVisible;

        this.applySpriteStates();
    }

    // room entry sends this right behind the floor plan; a room whose thickness is
    // the default coalesces into the build that already happened. A genuine later
    // change still rebuilds, which is the only case that pays for the teardown.
    public setPlaneThickness(wallThickness: number, floorThickness: number): void {
        if (
            wallThickness === this._wallThickness &&
            floorThickness === this._floorThickness
        )
            return;

        this._wallThickness = wallThickness;
        this._floorThickness = floorThickness;

        if (this._mapData) this.rebuildPlanes();
    }

    public setBackgroundColor(color: number, backgroundOnly: boolean = true): void {
        this._bgColor = color;
        this._bgColorOnly = backgroundOnly;

        this.applySpriteStates();
    }

    // ------------------------------------------------------------------
    // M2: room object lifecycle (port of Room.createRoomObjectAndInitalize)
    // ------------------------------------------------------------------

    public createRoomObjectAndInitialize(
        objectId: number,
        type: string,
        category: RoomObjectCategoryEnum,
    ): IRoomObjectController | undefined {
        if (this._disposed) return undefined;

        // same-id re-add replaces the object, matching legacy manager semantics
        if (this._registry.get(category, objectId))
            this.removeObject(objectId, category, true);

        const loader = GetRoomContentLoader();

        let assetName = type;
        let collection: IGraphicAssetCollection | undefined = undefined;
        let visualizationType = type;
        let logicType = type;
        let isLoading = false;

        if (loader.isLoaderType(type)) {
            collection = loader.getCollection(assetName);

            if (!collection) {
                isLoading = true;

                loader.downloadAsset(type, this._dispatcher);

                assetName = loader.getPlaceholderName(type);
                collection = loader.getCollection(assetName);

                if (!collection) return undefined;
            }

            if (collection.data.visualizationType)
                visualizationType = collection.data.visualizationType;
            if (collection.data.logicType) logicType = collection.data.logicType;
        }

        const object = new RoomObject(objectId, 1, type);

        const visualizationEntry = resolveVisualization(visualizationType);
        const visualization = new visualizationEntry.visualization();

        // asset writes route through the per-object dynamic registry, reads fall through
        const shim: DynamicAssetCollection | null = collection
            ? this._dynamicTextures.wrap(collection, object.instanceId)
            : null;

        visualization.asset = shim ?? undefined;

        const visualizationData = this._visualCache.get(
            assetName,
            visualizationType,
            collection?.data ?? undefined,
        );

        if (!visualizationData || !visualization.initialize(visualizationData)) {
            visualization.dispose();
            shim?.teardown();
            object.dispose();

            return undefined;
        }

        object.setVisualization(visualization);

        const logic = new (resolveLogic(logicType))();

        logic.eventHandler = this._eventHandler;

        object.setLogic(logic);
        logic.initialize(collection?.data ?? undefined);

        // avatar textures are host-owned leases now (E2); no quarantine resolver needed
        const node = new ObjectNode(this.scene.depthLayer);

        node.owner = { object, category };

        this.scene.objectLayer.addChild(node.container);

        const handle = new RoomObjectHandle(object, node, category, {
            toCanvas: (x, y) => ({
                x: x + this.scene.cameraOffsetX,
                y: y + this.scene.cameraOffsetY,
            }),
        });

        this._registry.add({ object, node, category, assetShim: shim, handle });
        this._depthDirty = true;

        if (!isLoading) {
            this.objectInitialized(objectId, category);

            object.isReady = true;
        }

        return object;
    }

    public getObject(
        objectId: number,
        category: RoomObjectCategoryEnum,
    ): IRoomObjectController | undefined {
        return this._registry.get(category, objectId)?.object;
    }

    public removeObject(
        objectId: number,
        category: RoomObjectCategoryEnum,
        silent: boolean = false,
    ): void {
        const entry = this._registry.remove(category, objectId);

        if (!entry) return;

        this.disposeEntry(entry);

        if (category === RoomObjectCategoryEnum.Wall)
            this.updateWallItemMask(objectId, false);

        this._depthDirty = true;

        if (!silent) this.events.emit('object-removed', { objectId, category });
    }

    // ------------------------------------------------------------------
    // M2: furniture verbs (port of the Room.ts forwarding family)
    // ------------------------------------------------------------------

    public addFurnitureFloorByTypeName(
        objectId: number,
        typeName: string,
        location: IVector3D,
        direction: IVector3D,
        state: number,
        objectData?: IObjectData,
        extra: number = NaN,
        expires: number = -1,
        usagePolicy: FurnitureUsagePolicyEnum = FurnitureUsagePolicyEnum.Nobody,
        ownerId: number = 0,
        ownerName: string = '',
        realRoomObject: boolean = true,
        sizeZ: number = -1,
        typeId: number = -1,
    ): boolean {
        const roomObject = this.createRoomObjectAndInitialize(
            objectId,
            typeName,
            RoomObjectCategoryEnum.Floor,
        );

        if (roomObject) {
            const loader = GetRoomContentLoader();

            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureColor,
                loader.getFurnitureFloorColorIndex(typeId),
            );
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureTypeId, typeId);
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureAdUrl, '');
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureRealRoomObject,
                realRoomObject ? 1 : 0,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureExpiryTime,
                expires,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureExpirtyTimestamp,
                GetTickerTime(),
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureUsagePolicy,
                usagePolicy,
            );
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureOwnerId, ownerId);
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureOwnerName,
                ownerName,
            );

            // R1: surface math reads these off the handle, so the resolver never has
            // to know the content loader exists
            const surface = loader.getFurnitureFloorSurface(typeId);

            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureCanStandOn,
                surface?.canStandOn ? 1 : 0,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureCanSitOn,
                surface?.canSitOn ? 1 : 0,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureCanLayOn,
                surface?.canLayOn ? 1 : 0,
            );
        }

        if (
            !this.updateRoomObjectFloor(
                objectId,
                location,
                direction,
                state,
                objectData,
                extra,
            )
        )
            return false;

        if (sizeZ >= 0) {
            if (!this.updateRoomObjectFloorHeight(objectId, sizeZ)) return false;
        }

        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Floor,
        });

        return true;
    }

    public addFurnitureFloorByTypeId(
        objectId: number,
        typeId: number,
        location: IVector3D,
        direction: IVector3D,
        state: number,
        objectData?: IObjectData,
        extra: number = NaN,
        expires: number = -1,
        usagePolicy: FurnitureUsagePolicyEnum = FurnitureUsagePolicyEnum.Nobody,
        ownerId: number = 0,
        ownerName: string = '',
        realRoomObject: boolean = true,
        sizeZ: number = -1,
    ): boolean {
        return this.addFurnitureFloorByTypeName(
            objectId,
            GetRoomContentLoader().getFurnitureFloorNameForTypeId(typeId),
            location,
            direction,
            state,
            objectData,
            extra,
            expires,
            usagePolicy,
            ownerId,
            ownerName,
            realRoomObject,
            sizeZ,
            typeId,
        );
    }

    // wall items arrive as wire wall strings; the room's wall protocol resolves them
    public addFurnitureWall(
        objectId: number,
        typeId: number,
        wallPosition: string,
        state: number,
        data: string,
        expires: number = -1,
        usagePolicy: FurnitureUsagePolicyEnum = FurnitureUsagePolicyEnum.Nobody,
        ownerId: number = 0,
        ownerName: string = '',
        realRoomObject: boolean = true,
    ): boolean {
        const resolved = this.resolveWallLocation(wallPosition);

        if (!resolved) return false;

        const stuffData = new LegacyDataType();

        stuffData.setString(data);

        const loader = GetRoomContentLoader();
        const typeName = loader.getFurnitureWallNameForTypeId(
            typeId,
            stuffData.getLegacyString(),
        );
        const roomObject = this.createRoomObjectAndInitialize(
            objectId,
            typeName,
            RoomObjectCategoryEnum.Wall,
        );

        if (roomObject) {
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureColor,
                loader.getFurnitureWallColorIndex(typeId),
            );
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureTypeId, typeId);
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureAdUrl, '');
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureRealRoomObject,
                realRoomObject ? 1 : 0,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureExpiryTime,
                expires,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureExpirtyTimestamp,
                GetTickerTime(),
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureUsagePolicy,
                usagePolicy,
            );
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureOwnerId, ownerId);
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureOwnerName,
                ownerName,
            );
        }

        if (
            !this.updateRoomObjectWallByVector(
                objectId,
                resolved.location,
                resolved.direction,
                state,
                stuffData.getLegacyString(),
            )
        )
            return false;

        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Wall,
        });

        return true;
    }

    // build-mode ghost: wall item added at a resolved vector location (no wire string)
    public addFurnitureWallByVector(
        objectId: number,
        typeId: number,
        location: IVector3D,
        direction: IVector3D,
        state: number,
        data: string,
        realRoomObject: boolean = false,
    ): boolean {
        const stuffData = new LegacyDataType();

        stuffData.setString(data);

        const loader = GetRoomContentLoader();
        const typeName = loader.getFurnitureWallNameForTypeId(
            typeId,
            stuffData.getLegacyString(),
        );
        const roomObject = this.createRoomObjectAndInitialize(
            objectId,
            typeName,
            RoomObjectCategoryEnum.Wall,
        );

        if (roomObject) {
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureColor,
                loader.getFurnitureWallColorIndex(typeId),
            );
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureTypeId, typeId);
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureAdUrl, '');
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureRealRoomObject,
                realRoomObject ? 1 : 0,
            );
            roomObject.model.setValue(
                RoomObjectVariableEnum.FurnitureUsagePolicy,
                FurnitureUsagePolicyEnum.Nobody,
            );
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureOwnerId, 0);
            roomObject.model.setValue(RoomObjectVariableEnum.FurnitureOwnerName, '');
        }

        if (
            !this.updateRoomObjectWallByVector(
                objectId,
                location,
                direction,
                state,
                stuffData.getLegacyString(),
            )
        )
            return false;

        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Wall,
        });

        return true;
    }

    public updateRoomObjectFloor(
        objectId: number,
        location: IVector3D | undefined,
        direction: IVector3D | undefined,
        state: number,
        data?: IObjectData,
        extra?: number,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Floor);

        if (!object) return false;

        object.processUpdateMessage(new RoomObjectUpdateMessage(location, direction));
        object.processUpdateMessage(new ObjectDataUpdateMessage(state, data, extra));

        return true;
    }

    public updateRoomObjectWall(
        objectId: number,
        wallPosition: string,
        state: number,
        data: string,
    ): boolean {
        const resolved = this.resolveWallLocation(wallPosition);

        if (!resolved) return false;

        return this.updateRoomObjectWallByVector(
            objectId,
            resolved.location,
            resolved.direction,
            state,
            data,
        );
    }

    public updateRoomObjectWallLocation(
        objectId: number,
        location: IVector3D | undefined,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Wall);

        if (!object || !object.logic) return false;

        object.logic.processUpdateMessage(
            new ObjectMoveUpdateMessage(location, undefined, undefined),
        );

        this.updateWallItemMask(objectId);

        return true;
    }

    public updateRoomObjectWallState(
        objectId: number,
        state: number,
        data: string,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Wall);

        if (!object || !object.logic) return false;

        const stuffData = new LegacyDataType();

        stuffData.setString(data);

        object.processUpdateMessage(new ObjectDataUpdateMessage(state, stuffData));

        return true;
    }

    public updateRoomObjectWallItemData(objectId: number, data: string): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Wall);

        if (!object || !object.logic) return false;

        object.processUpdateMessage(new ObjectItemDataUpdateMessage(data));

        return true;
    }

    public updateRoomObjectFloorHeight(objectId: number, height: number): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Floor);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectHeightUpdateMessage(undefined, undefined, height),
        );

        return true;
    }

    public updateRoomObjectFloorExpiration(objectId: number, expires: number): boolean {
        return this.updateExpiration(objectId, RoomObjectCategoryEnum.Floor, expires);
    }

    public updateRoomObjectWallExpiration(objectId: number, expires: number): boolean {
        return this.updateExpiration(objectId, RoomObjectCategoryEnum.Wall, expires);
    }

    // roller/wired slide: MovingObjectLogic interpolates between source and target
    public slideObject(
        objectId: number,
        category: RoomObjectCategoryEnum,
        source: IVector3D | undefined,
        target: IVector3D | undefined,
        direction: IVector3D | undefined,
        animationTime?: number,
        easing: WiredEasing = WiredEasing.Linear,
    ): boolean {
        const object = this.getObject(objectId, category);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectMoveUpdateMessage(
                source,
                target,
                direction,
                true,
                animationTime,
                false,
                easing,
            ),
        );

        if (category === RoomObjectCategoryEnum.Wall) this.updateWallItemMask(objectId);

        return true;
    }

    // legacy updateRoomObjectState: advance the automatic state index (double-click use)
    public toggleRoomObjectState(
        objectId: number,
        category: RoomObjectCategoryEnum,
    ): boolean {
        const object = this.getObject(objectId, category);

        if (!object?.logic) return false;

        const currentState = object.model.getValue<number>(
            RoomObjectVariableEnum.FurnitureAutomaticStateIndex,
        );
        const nextState = Number.isFinite(currentState) ? currentState + 1 : 1;
        const dataFormat = object.model.getValue<ObjectDataFlagsEnum>(
            RoomObjectVariableEnum.FurnitureDataFormat,
        );
        const data = GetObjectDataForFlags(dataFormat);
        const extra = object.model.getValue<number>(
            RoomObjectVariableEnum.FurnitureExtras,
        );

        object.model.setValue(
            RoomObjectVariableEnum.FurnitureAutomaticStateIndex,
            nextState,
        );
        data?.initializeFromRoomObjectModel(object.model);
        object.processUpdateMessage(
            new ObjectDataUpdateMessage(
                nextState,
                data,
                Number.isFinite(extra) ? extra : 0,
            ),
        );

        return true;
    }

    public updateRoomObjectUser(
        objectId: number,
        location: IVector3D | undefined,
        target: IVector3D | undefined = undefined,
        canStandUp: boolean = false,
        baseY: number = 0,
        direction: IVector3D | undefined = undefined,
        headDirection: number = NaN,
        animationTime: number = NaN,
        easing: WiredEasing = WiredEasing.Linear,
        arcHeight: number = 0,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        if (!location) location = object.getLocation();
        if (!direction) direction = object.getDirection();

        if (isNaN(headDirection))
            headDirection = object.model.getValue<number>(
                RoomObjectVariableEnum.HeadDirection,
            );

        // legacy updateObjectUser runs source AND walk target through fixedUserLocation
        object.processUpdateMessage(
            new ObjectAvatarUpdateMessage(
                location ? this.fixedUserLocation(location) : location,
                target ? this.fixedUserLocation(target) : target,
                direction,
                headDirection,
                canStandUp,
                baseY,
                false,
                animationTime,
                false,
                easing,
                arcHeight,
            ),
        );

        return true;
    }

    public updateRoomObjectUserDirection(
        objectId: number,
        direction: IVector3D,
        headDirection: number,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectAvatarDirectionUpdateMessage(undefined, direction, headDirection),
        );

        return true;
    }

    public updateRoomObjectUserPosture(
        objectId: number,
        type: string,
        parameter: string = '',
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectAvatarPostureUpdateMessage(type, parameter),
        );

        return true;
    }

    // port of Room.addRoomObjectUser: pets resolve their object type from the figure
    public addRoomObjectUser(
        objectId: number,
        location: IVector3D,
        direction: IVector3D,
        headDirection: number,
        type: RoomObjectUserType,
        figure: string,
        gender?: string,
    ): boolean {
        if (this._registry.get(RoomObjectCategoryEnum.Unit, objectId)) return false;

        let objectType = RoomObjectUserTypeUtils.getAvatarTypeName(type);

        if (objectType === RoomObjectUserTypeName.Pet)
            objectType = this.getPetType(figure);

        if (!objectType) return false;

        const roomObject = this.createRoomObjectAndInitialize(
            objectId,
            objectType,
            RoomObjectCategoryEnum.Unit,
        );

        if (!roomObject) return false;

        roomObject.processUpdateMessage(
            new ObjectAvatarUpdateMessage(
                this.fixedUserLocation(location),
                undefined,
                direction,
                headDirection,
                false,
                0,
            ),
        );

        // gender rides along so validateAvatarFigure runs on the entry figure, not
        // only on a later UserChange (whose unchanged figure string skips the rebuild)
        if (figure)
            roomObject.processUpdateMessage(
                new ObjectAvatarFigureUpdateMessage(figure, gender),
            );

        this.events.emit('object-added', {
            objectId,
            category: RoomObjectCategoryEnum.Unit,
        });

        return true;
    }

    public updateRoomObjectUserOwn(objectId: number): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(new ObjectAvatarOwnMessage());

        return true;
    }

    // legacy action switch: one RoomObjectVariableEnum key -> one avatar DTO
    public updateRoomObjectUserAction(
        objectId: number,
        action: RoomObjectVariableEnum,
        value: number,
        parameter: string = '',
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        let message: ObjectStateUpdateMessage | undefined = undefined;

        switch (action) {
            case RoomObjectVariableEnum.Blocked:
                object.model.setValue(action, value === 1 ? 1 : 0);
                return true;
            case RoomObjectVariableEnum.FigureTalk:
                message = new ObjectAvatarChatUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.FigureSleep:
                message = new ObjectAvatarSleepUpdateMessage(value === 1);
                break;
            case RoomObjectVariableEnum.FigureIsTyping:
                message = new ObjectAvatarTypingUpdateMessage(value === 1);
                break;
            case RoomObjectVariableEnum.FigureIsMuted:
                message = new ObjectAvatarMutedUpdateMessage(value === 1);
                break;
            case RoomObjectVariableEnum.FigureCarryObject:
                message = new ObjectAvatarCarryObjectUpdateMessage(value, parameter);
                break;
            case RoomObjectVariableEnum.FigureUseObject:
                message = new ObjectAvatarUseObjectUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.FigureDance:
                message = new ObjectAvatarDanceUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.FigureGainedExperience:
                message = new ObjectAvatarExperienceUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.FigureNumberValue:
                message = new ObjectAvatarPlayerValueUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.FigureSign:
                message = new ObjectAvatarSignUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.FigureExpression:
                message = new ObjectAvatarExpressionUpdateMessage(value);
                break;
            case RoomObjectVariableEnum.IsPlayingGame:
                message = new ObjectAvatarPlayingGameUpdateMessage(value === 1);
                break;
            case RoomObjectVariableEnum.FigureGuideStatus:
                message = new ObjectAvatarGuideStatusUpdateMessage(value);
                break;
        }

        if (!message) return false;

        object.processUpdateMessage(message);

        return true;
    }

    public updateRoomObjectUserFigure(
        objectId: number,
        figure: string,
        gender: string = '',
        subType: string = '',
        isRiding: boolean = false,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectAvatarFigureUpdateMessage(figure, gender, subType, isRiding),
        );

        return true;
    }

    public updateRoomObjectUserFlatControl(objectId: number, level: string): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectAvatarFlatControlUpdateMessage(parseInt(level)),
        );

        return true;
    }

    public updateRoomObjectUserEffect(
        objectId: number,
        effectId: number,
        delay: number = 0,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(
            new ObjectAvatarEffectUpdateMessage(effectId, delay),
        );

        return true;
    }

    public updateRoomObjectUserGesture(objectId: number, gestureId: number): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(new ObjectAvatarGestureUpdateMessage(gestureId));

        return true;
    }

    public updateRoomObjectUserPetGesture(objectId: number, gesture: string): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Unit);

        if (!object) return false;

        object.processUpdateMessage(new ObjectAvatarPetGestureUpdateMessage(gesture));

        return true;
    }

    // wired-movement z fixup: land the object on a whole screen pixel (react port)
    public roundSlideLocation(location: IVector3D): IVector3D {
        const projection = this.sceneProjection(this._scale);

        projection.getScreenPosition(location.x, location.y, location.z, this._scratch);

        const screenY = this._scratch.y;

        projection.getScreenPosition(
            location.x,
            location.y,
            location.z + 0.01,
            this._scratch,
        );

        const pixelsPerZUnit = (screenY - this._scratch.y) * 100;
        const fractionalPixelOffset = screenY - Math.round(screenY);

        if (!pixelsPerZUnit) return new Vector3d(location.x, location.y, location.z);

        return new Vector3d(
            location.x,
            location.y,
            location.z + fractionalPixelOffset / pixelsPerZUnit,
        );
    }

    public resolveWallLocation(
        wallPosition: string,
    ): { location: IVector3D; direction: IVector3D } | undefined {
        const protocol = this._wallProtocol;

        if (!protocol) return undefined;

        const parsed = WallProtocol.parse(wallPosition);
        const position = protocol.resolvePosition(
            parsed.wallX,
            parsed.wallY,
            parsed.localX,
            parsed.localY,
            parsed.direction,
        );

        return {
            location: new Vector3d(position.x, position.y, position.z),
            direction: new Vector3d(WallProtocol.directionToAngle(parsed.direction)),
        };
    }

    public resolveWallGridLocation(
        x: number,
        y: number,
        offsetX: number,
        offsetY: number,
        direction: string,
    ): IVector3D | undefined {
        const protocol = this._wallProtocol;

        if (!protocol) return undefined;

        const position = protocol.resolvePosition(x, y, offsetX, offsetY, direction);

        return new Vector3d(position.x, position.y, position.z);
    }

    // wall furniture plane masks (window holes); the room object logic no longer exists
    public updateWallItemMask(objectId: number, add: boolean = true): void {
        const maskName = `${RoomObjectCategoryEnum.Wall}_${objectId}`;
        const entry = this._registry.get(RoomObjectCategoryEnum.Wall, objectId);

        let changed = false;

        if (
            add &&
            entry &&
            entry.object.model.getValue<boolean>(
                RoomObjectVariableEnum.FurnitureUsesPlaneMask,
            )
        ) {
            const maskType = entry.object.model.getValue<string>(
                RoomObjectVariableEnum.FurniturePlaneMaskType,
            );
            const location = entry.object.getLocation();

            this._furniMasks.set(maskName, {
                type: maskType,
                location: new Vector3d(location.x, location.y, location.z),
                category: '',
            });

            changed = true;
        } else if (this._furniMasks.delete(maskName)) {
            changed = true;
        }

        if (changed) {
            this.applyAllMasks();
            this.applySpriteStates();
        }
    }

    // ------------------------------------------------------------------
    // R1: surface + placement verbs over SurfaceResolver
    // ------------------------------------------------------------------

    // Which tile of a walkable floor item the pointer is over — the object-surface
    // counterpart of the plane hit the Picker already resolves. Pointer policy uses
    // it to claim a click that would otherwise walk to the tile behind the furni.
    public surfaceLocation(
        handle: RoomObjectHandle,
        pointer: SurfacePointer,
    ): IVector3D | undefined {
        return this._surfaces.surfaceLocation(handle, pointer);
    }

    public moveFloorItemTo(
        objectId: number,
        category: RoomObjectCategoryEnum,
        event: RoomObjectTileMouseEvent,
        origin: PlacementOrigin,
    ): boolean {
        const handle = this._registry.get(category, objectId)?.handle;

        return handle ? this._surfaces.moveFurnitureTo(handle, event, origin) : false;
    }

    public moveWallItemTo(objectId: number, event: RoomObjectWallMouseEvent): boolean {
        const handle = this._registry.get(
            RoomObjectCategoryEnum.Wall,
            objectId,
        )?.handle;

        return handle ? this._surfaces.moveWallItemTo(handle, event) : false;
    }

    // Dropping a unit validates as bare floor, not as a footprint — the legacy
    // asymmetry: a pet DRAG goes through moveFloorItemTo, its drop lands here.
    public moveUnitTo(objectId: number, event: RoomObjectTileMouseEvent): boolean {
        const handle = this._registry.get(
            RoomObjectCategoryEnum.Unit,
            objectId,
        )?.handle;
        const x = snapToTile(event.tileX);
        const y = snapToTile(event.tileY);

        if (!handle || !this._wallProtocol?.isRoomTile(x, y)) return false;

        handle.setLocation(new Vector3d(x, y, this._wallProtocol.getHeight(x, y)));

        return true;
    }

    // undefined means the turn does not fit where the object stands; a type with no
    // allowed-directions ring answers with its own facing, which is "no change"
    public nextValidDirection(
        objectId: number,
        category: RoomObjectCategoryEnum,
        forward: boolean,
    ): number | undefined {
        const handle = this._registry.get(category, objectId)?.handle;

        return handle ? this._surfaces.nextValidDirection(handle, forward) : undefined;
    }

    public initialDirection(
        objectId: number,
        category: RoomObjectCategoryEnum,
    ): number | undefined {
        const handle = this._registry.get(category, objectId)?.handle;

        return handle ? this._surfaces.initialDirection(handle) : undefined;
    }

    // ------------------------------------------------------------------
    // frame phases
    // ------------------------------------------------------------------

    // ingest: swap placeholder objects to their real content, 40ms budget per frame
    private onIngestFrame(): void {
        if (this._skipContentProcessing) {
            this._skipContentProcessing = false;

            return;
        }

        const start = performance.now();

        while (this._pendingContentTypes.length) {
            const type = this._pendingContentTypes.shift();

            if (!type) continue;

            const collection = GetRoomContentLoader().getCollection(type);

            if (!collection) {
                // a settled download with no collection is a failure or cancel; the
                // queue entry was its only retry, so re-request instead of dropping
                this.retryContentDownload(type);

                continue;
            }

            this._contentRetryCounts.delete(type);
            this.reinitializeObjectsByType(type);

            if (performance.now() - start >= CONTENT_PROCESS_BUDGET_MS) {
                this._skipContentProcessing = true;

                break;
            }
        }
    }

    private retryContentDownload(type: string): void {
        const attempts = this._contentRetryCounts.get(type) ?? 0;

        if (attempts >= CONTENT_RETRY_LIMIT) {
            // log exactly once per type, then stop counting
            if (attempts === CONTENT_RETRY_LIMIT) {
                this._contentRetryCounts.set(type, attempts + 1);

                NitroLogger.error(
                    `RoomStage: content '${type}' failed after ${CONTENT_RETRY_LIMIT} retries; its objects stay placeholders`,
                );
            }

            return;
        }

        this._contentRetryCounts.set(type, attempts + 1);

        GetRoomContentLoader().downloadAsset(type, this._dispatcher);
    }

    private onLogicFrame(clock: FrameClock): void {
        const time = clock.time;

        for (const category of LOGIC_CATEGORIES) {
            for (const entry of this._registry.category(category))
                entry.object.logic?.update(time);
        }
    }

    private onVisualsFrame(clock: FrameClock): void {
        const renderer = this._deps.gpu.renderer;

        if (renderer)
            this.scene.setViewport(renderer.screen.width, renderer.screen.height);

        // per-frame pointer upkeep: move throttle reset + stale-hover retest
        this._picker.onFrame();

        const geometryUpdateId = this._geometry.updateId;
        const time = clock.time;

        if (
            this._rasterCatchUp ||
            geometryUpdateId !== this._rasterSyncGeometryId ||
            time - this._rasterSyncAt >= FrameClock.ANIMATION_INTERVAL_MS
        ) {
            this._rasterSyncAt = time;
            this._rasterSyncGeometryId = geometryUpdateId;
            // pending work keeps the check per-tick so failed rasters retry next frame
            this._rasterCatchUp = this._rasterizer.sync(this._planes, this._scale) > 0;
        }

        const projection = this.sceneProjection(this._scale);

        let order = 0;
        let depthDirty = this._depthDirty;

        for (const entry of this._registry.all()) {
            const visualization = entry.object.visualization as
                IRoomObjectSpriteVisualization | undefined;

            if (!visualization) continue;

            const locationChanged = entry.node.updateLocation(
                entry.object,
                projection,
                geometryUpdateId,
            );

            visualization.update(this._geometry, time, true, false);

            if (
                entry.node.sync(
                    visualization.sprites,
                    visualization.instanceId,
                    visualization.updateSpriteCounter,
                    locationChanged,
                    order,
                )
            )
                depthDirty = true;

            // per-frame stable order counter: each rendered sprite takes one slot
            order += entry.node.visibleCount;
        }

        if (depthDirty) this.scene.depthLayer.sortRenderLayerChildren();

        this._depthDirty = false;

        this._frameStamp = this.visualStamp();

        this.cullObjects(renderer);
    }

    // whole-object culling; sprites of culled nodes are skipped by the depth layer.
    // Gated to frames where the stamp or the view rect moved; cullArea on each node
    // makes the pass a rect test per node instead of a getGlobalBounds walk
    private cullObjects(renderer: Renderer | null): void {
        // detached scenes (previews, inactive rooms) skip culling; clear stale flags
        // once so a later blit can never drop objects on culled=true from another view
        if (!renderer || !this.scene.container.parent) {
            if (this._culledObjects) {
                this._culledObjects = false;
                this._cullStamp = NaN;

                for (const entry of this._registry.all())
                    entry.node.container.culled = false;
            }

            return;
        }

        const screen = renderer.screen;

        if (
            this._cullStamp === this._frameStamp &&
            this._cullScreenW === screen.width &&
            this._cullScreenH === screen.height
        )
            return;

        this._cullStamp = this._frameStamp;
        this._cullScreenW = screen.width;
        this._cullScreenH = screen.height;
        this._culledObjects = true;

        Culler.shared.cull(this.scene.objectLayer, screen, false);
    }

    // ------------------------------------------------------------------
    // internals
    // ------------------------------------------------------------------

    // pet figures encode the pet type id as their first space-separated token
    private getPetType(figure: string): string | undefined {
        if (!figure) return undefined;

        const parts = figure.split(' ');

        if (parts.length < 2) return undefined;

        return GetRoomContentLoader().getPetNameForType(parseInt(parts[0]));
    }

    // legacy RoomEngine.fixedUserLocation: a unit whose server z sits on the bare floor
    // (stacking height == model tile height, nothing stacked on the tile) takes the
    // floor altitude instead — the half-step lift beside a tile exactly one level up
    private fixedUserLocation(location: IVector3D): IVector3D {
        const protocol = this._wallProtocol;

        if (!protocol) return new Vector3d(location.x, location.y, location.z);

        let z = location.z;
        const stackHeight = this._surfaces.heightMap.getTileHeight(
            location.x,
            location.y,
        );
        const tileHeight = protocol.getHeight(location.x, location.y);

        if (
            Math.abs(z - stackHeight) < 0.02 &&
            Math.abs(stackHeight - tileHeight) < 0.02
        ) {
            z = protocol.getFloorAltitude(location.x, location.y);
        }

        return new Vector3d(location.x, location.y, z);
    }

    private disposeEntry(entry: RoomObjectEntry): void {
        entry.object.tearDown();
        entry.object.dispose();
        // covers the legacy dispose path that drops `_asset` without removeReference
        entry.assetShim?.teardown();
        entry.node.dispose(this._deps.gpu);
    }

    // port of Room.objectInitialized: masks, stuff-data replay, content event
    private objectInitialized(
        objectId: number,
        category: RoomObjectCategoryEnum,
    ): void {
        if (category === RoomObjectCategoryEnum.Wall) this.updateWallItemMask(objectId);

        const object = this.getObject(objectId, category);

        if (!object) return;

        const dataFormat = object.model.getValue<ObjectDataFlagsEnum>(
            RoomObjectVariableEnum.FurnitureDataFormat,
        );

        if (!isNaN(dataFormat)) {
            const data = GetObjectDataForFlags(dataFormat);

            if (data) {
                data.initializeFromRoomObjectModel(object.model);

                object.processUpdateMessage(
                    new ObjectDataUpdateMessage(object.getState(0), data),
                );
            }
        }

        this.events.emit('object-content-updated', { objectId, category });
    }

    // port of Room.reinitializeRoomObjectsByType: placeholder objects get the real content
    private reinitializeObjectsByType(type: string): void {
        const loader = GetRoomContentLoader();
        const collection = loader.getCollection(type);

        if (!collection) return;

        const visualizationData = this._visualCache.get(
            type,
            collection.data.visualizationType,
            collection.data,
        );
        const failed: RoomObjectEntry[] = [];

        for (const entry of this._registry.all()) {
            if (entry.object.type !== type) continue;

            const visualization = new (resolveVisualization(
                collection.data.visualizationType,
            ).visualization)();
            const shim = this._dynamicTextures.wrap(
                collection,
                entry.object.instanceId,
            );

            visualization.asset = shim;

            if (visualizationData && visualization.initialize(visualizationData)) {
                const oldShim = entry.assetShim;

                entry.object.setVisualization(visualization);
                oldShim?.teardown();
                entry.assetShim = shim;

                const logic = new (resolveLogic(collection.data.logicType))();

                logic.eventHandler = this._eventHandler;

                entry.object.setLogic(logic);
                logic.initialize(collection.data);

                this.objectInitialized(entry.object.id, entry.category);

                entry.object.isReady = true;
                this._depthDirty = true;

                continue;
            }

            visualization.dispose();
            shim.teardown();
            failed.push(entry);
        }

        for (const entry of failed) this.removeObject(entry.object.id, entry.category);
    }

    private updateRoomObjectWallByVector(
        objectId: number,
        location: IVector3D | undefined,
        direction: IVector3D | undefined,
        state: number,
        data: string,
    ): boolean {
        const object = this.getObject(objectId, RoomObjectCategoryEnum.Wall);

        if (!object || !object.logic) return false;

        const stuffData = new LegacyDataType();

        stuffData.setString(data);

        object.processUpdateMessage(new RoomObjectUpdateMessage(location, direction));
        object.processUpdateMessage(new ObjectDataUpdateMessage(state, stuffData));

        this.updateWallItemMask(objectId);

        return true;
    }

    private updateExpiration(
        objectId: number,
        category: RoomObjectCategoryEnum,
        expires: number,
    ): boolean {
        const object = this.getObject(objectId, category);

        if (!object) return false;

        object.model.setValue(RoomObjectVariableEnum.FurnitureExpiryTime, expires);
        object.model.setValue(
            RoomObjectVariableEnum.FurnitureExpirtyTimestamp,
            GetTickerTime(),
        );

        return true;
    }

    private removeHook(hooks: FrameHook[], hook: FrameHook): void {
        const index = hooks.indexOf(hook);

        if (index !== -1) hooks.splice(index, 1);
    }

    private planeIdForType(type: PlaneKind): string {
        if (type === PlaneKind.FLOOR) return this._floorType;
        if (type === PlaneKind.WALL) return this._wallType;

        return this._landscapeType;
    }

    // plane-signature externals: material identity+readiness (texture uid flips when
    // the 'room' assets land) and the gpu raster generation
    private planeExternals(node: PlaneNode, scale: number): string {
        const material = this._adapter.getMaterial(node.id, node.type, scale);
        const animation =
            node.type === PlaneKind.LANDSCAPE &&
            this._adapter.isLandscapeAnimated(node.id, scale)
                ? this.landscapeTime
                : 0;

        return `${this._rasterGeneration}|${material.texture.uid}|${material.color}|${animation}`;
    }

    public setLandscapeAnimationPaused(paused: boolean): void {
        this._pausedLandscapeTime = paused ? this.landscapeTime : null;
    }

    private get landscapeTime(): number {
        return (
            this._pausedLandscapeTime ??
            landscapeAnimationTime(this._deps.driver.clock.time)
        );
    }

    private sceneProjection(scale: number): IsoProjection {
        let projection = this._sceneProjections.get(scale);

        if (!projection) {
            projection = IsoProjection.createSceneProjection(scale);

            // late-created projections must still carry the door depth displacement
            for (const door of this._doors)
                this.applyDoorDisplacement(projection, door);

            this._sceneProjections.set(scale, projection);
        }

        return projection;
    }

    private setScale(scale: number): void {
        if (scale === this._scale) return;

        this._scale = scale;

        // re-projects all corners and re-rasterizes every plane at the new scale
        this.refreshGeometry();

        if (this._cameraTarget)
            this.centerOnTile(
                this._cameraTarget.x,
                this._cameraTarget.y,
                this._cameraTarget.z,
            );
    }

    private centerOnTile(x: number, y: number, z: number): void {
        this._cameraTarget = { x, y, z };

        const renderer = this._deps.gpu.renderer;

        if (!renderer) return;

        this.sceneProjection(this._scale).getScreenPoint(x, y, z, this._point);

        this.scene.setCameraOffset(
            Math.round(renderer.screen.width / 2 - this._point.x),
            Math.round(renderer.screen.height / 2 - this._point.y),
        );
    }

    // port of RoomVisualization.createPlanesAndSprites against the reusable parser
    private rebuildPlanes(): void {
        const mapData = this._mapData;

        if (!mapData) return;

        for (const plane of this._planes) plane.dispose(this._deps.gpu);

        this._planes = [];

        const parser = this._planeParser;

        parser.floorThicknessMultiplier = this._floorThickness;
        parser.wallThicknessMultiplier = this._wallThickness;

        parser.clearHighlightArea();

        if (!parser.initializeFromMapData(mapData)) return;

        const dimensions = mapData.dimensions;

        let randomSeed = Math.trunc(
            dimensions.minX * 423 +
                dimensions.maxX * 671 +
                dimensions.minY * 913 +
                dimensions.maxY * 7509,
        );

        const maxLandscapeWidth = this.getLandscapeWidth();
        const maxLandscapeHeight = this.getLandscapeHeight();

        let landscapeOffsetX = 0;

        for (let index = 0; index < parser.planeCount; index++) {
            const location = parser.getPlaneLocation(index);
            const leftSide = parser.getPlaneLeftSide(index);
            const rightSide = parser.getPlaneRightSide(index);
            const secondaryNormals = parser.getPlaneSecondaryNormals(index);
            const planeType = parser.getPlaneType(index);

            if (!location || !leftSide || !rightSide) return;

            const cross = Vector3d.crossProduct(leftSide, rightSide);

            randomSeed = ToInt32(Math.trunc(randomSeed * 7613 + 517) >>> 0);

            let plane: PlaneNode | undefined = undefined;

            if (planeType === PlaneKind.FLOOR) {
                // world-grid texture anchor: the FULL -(minCorner + 0.5), not just its
                // fractional part — the raster wraps it by the texture's real period, so
                // patterns spanning 2+ tiles stay world-aligned on quarter-tile stair
                // strips. Legacy kept only the fraction and lost tile parity; on a
                // tile-periodic texture the two are pixel-identical.
                const textureOffsetX = -(location.x + leftSide.x + 0.5);
                const textureOffsetY = -(location.y + rightSide.y + 0.5);

                plane = new PlaneNode(
                    PlaneKind.FLOOR,
                    location,
                    leftSide,
                    rightSide,
                    secondaryNormals,
                    randomSeed,
                    textureOffsetX,
                    textureOffsetY,
                );
                plane.shadeColor =
                    cross.z !== 0
                        ? FLOOR_COLOR
                        : cross.x !== 0
                          ? FLOOR_COLOR_RIGHT
                          : FLOOR_COLOR_LEFT;
            } else if (planeType === PlaneKind.WALL) {
                plane = new PlaneNode(
                    PlaneKind.WALL,
                    location,
                    leftSide,
                    rightSide,
                    secondaryNormals,
                    randomSeed,
                );
                plane.shadeColor =
                    cross.x === 0 && cross.y === 0
                        ? WALL_COLOR_BORDER
                        : cross.y > 0
                          ? WALL_COLOR_TOP
                          : cross.y === 0
                            ? WALL_COLOR_SIDE
                            : WALL_COLOR_BOTTOM;
            } else if (planeType === PlaneKind.LANDSCAPE) {
                plane = new PlaneNode(
                    PlaneKind.LANDSCAPE,
                    location,
                    leftSide,
                    rightSide,
                    secondaryNormals,
                    randomSeed,
                    landscapeOffsetX,
                    0,
                    maxLandscapeWidth,
                    maxLandscapeHeight,
                );
                plane.shadeColor =
                    cross.y > 0
                        ? LANDSCAPE_COLOR_TOP
                        : cross.y === 0
                          ? LANDSCAPE_COLOR_SIDE
                          : LANDSCAPE_COLOR_BOTTOM;

                landscapeOffsetX = landscapeOffsetX + leftSide.length;
            }

            if (!plane) continue;

            plane.id = this.planeIdForType(plane.type);

            // hit ref carries the PARSER index — RoomLogic parses it back out of the tag
            const normalDirection = parser.getPlaneNormalDirection(index);

            if (normalDirection)
                plane.normalDirection = {
                    x: normalDirection.x,
                    y: normalDirection.y,
                    z: normalDirection.z,
                };

            setHitRef(plane.sprite, { kind: 'plane', plane, index });

            for (let i = 0; i < parser.getPlaneMaskCount(index); i++) {
                plane.addRectangleMask(
                    parser.getPlaneMaskLeftSideLoc(index, i),
                    parser.getPlaneMaskRightSideLoc(index, i),
                    parser.getPlaneMaskLeftSideLength(index, i),
                    parser.getPlaneMaskRightSideLength(index, i),
                );
            }

            this._planes.push(plane);
            this.scene.planeLayer.addChild(plane.sprite);
            // planes render through the shared depth layer with the objects
            this.scene.depthLayer.attach(plane.sprite);
        }

        // doors punch bitmap-mask holes into walls; landscapes stay hidden without windows
        const doorMasks: MaskDef[] = [];

        this._doors = [];

        for (const projection of this._sceneProjections.values())
            projection.clearDisplacements();

        for (let i = 0; i < mapData.doors.length; i++) {
            const door = mapData.doors[i];

            if (!door) continue;

            doorMasks.push({
                type: 'door',
                location: new Vector3d(door.x, door.y, door.z),
                category: 'hole',
            });

            // legacy door depth displacement so avatars/planes at the door sort behind
            if (door.dir === 90 || door.dir === 180) {
                this._doors.push(door);

                for (const projection of this._sceneProjections.values())
                    this.applyDoorDisplacement(projection, door);
            }
        }

        this._doorMasks = doorMasks;

        this.applyAllMasks();
        this.refreshGeometry();

        // camera: center on the entry door tile; fall back to the room center
        const door = mapData.doors[mapData.doors.length - 1];

        if (door && door.dir !== 0) {
            this.centerOnTile(door.x, door.y, door.z);
        } else {
            this.centerOnTile(
                (dimensions.minX + dimensions.maxX) / 2,
                (dimensions.minY + dimensions.maxY) / 2,
                0,
            );
        }

        this.events.emit('initialized', undefined);
    }

    private applyDoorDisplacement(
        projection: IsoProjection,
        door: { x: number; y: number; z: number; dir: number },
    ): void {
        // legacy stored the displacement on the integer door tile (RoomDoorX = x - 0.5)
        if (door.dir === 90)
            projection.setDisplacement(door.x - 0.5, door.y, door.z, -2000, 0, 0);
        if (door.dir === 180)
            projection.setDisplacement(door.x, door.y - 0.5, door.z, 0, -2000, 0);
    }

    private applyAllMasks(): void {
        this.applyBitmapMasks([...this._doorMasks, ...this._furniMasks.values()]);

        // mask sigs may have moved; skip the gate so the re-raster starts next frame
        this._rasterCatchUp = true;
    }

    // port of RoomVisualization.updatePlaneMasks for a full mask set
    private applyBitmapMasks(masks: MaskDef[]): void {
        const landscapeIndexes: number[] = [];
        const visibleLandscapes: number[] = [];

        for (let i = 0; i < this._planes.length; i++) {
            const plane = this._planes[i];

            plane.resetBitmapMasks();

            if (plane.type === PlaneKind.LANDSCAPE) landscapeIndexes.push(i);
        }

        for (const mask of masks) {
            for (let i = 0; i < this._planes.length; i++) {
                const plane = this._planes[i];

                if (plane.type !== PlaneKind.WALL && plane.type !== PlaneKind.LANDSCAPE)
                    continue;

                const dif = new Vector3d(
                    mask.location.x - plane.location.x,
                    mask.location.y - plane.location.y,
                    mask.location.z - plane.location.z,
                );
                const distance = Math.abs(
                    Vector3d.scalarProjection(
                        dif,
                        new Vector3d(plane.normal.x, plane.normal.y, plane.normal.z),
                    ),
                );

                if (distance >= 0.01) continue;

                const leftSideLoc = Vector3d.scalarProjection(
                    dif,
                    new Vector3d(plane.leftSide.x, plane.leftSide.y, plane.leftSide.z),
                );
                const rightSideLoc = Vector3d.scalarProjection(
                    dif,
                    new Vector3d(
                        plane.rightSide.x,
                        plane.rightSide.y,
                        plane.rightSide.z,
                    ),
                );

                if (
                    plane.type === PlaneKind.WALL ||
                    (plane.type === PlaneKind.LANDSCAPE && mask.category === 'hole')
                ) {
                    plane.addBitmapMask(mask.type, leftSideLoc, rightSideLoc);
                } else if (plane.type === PlaneKind.LANDSCAPE) {
                    plane.canBeVisible = true;

                    visibleLandscapes.push(i);
                }
            }
        }

        for (const index of landscapeIndexes) {
            if (visibleLandscapes.indexOf(index) < 0)
                this._planes[index].canBeVisible = false;
        }
    }

    // re-projects corners at the current scale and restacks paint order; changed
    // corners/scale flow into the raster signatures, no explicit dirtying needed
    private refreshGeometry(): void {
        const projection = this.sceneProjection(this._scale);

        // scale/displacement changed: location memos + visualization scale caches refresh
        this._geometry.increaseUpdateId();

        // planes share the depth layer with objects; their key needs the room origin base
        projection.getScreenPosition(0, 0, 0, this._scratch);

        const originKey = objectDepthKey(this._scratch.z, Math.round(this._scratch.x));

        for (let index = 0; index < this._planes.length; index++) {
            const plane = this._planes[index];

            plane.updateGeometry(projection);

            let depth =
                plane.relativeDepth +
                (plane.type === PlaneKind.FLOOR
                    ? FLOOR_RELATIVE_DEPTH
                    : WALL_RELATIVE_DEPTH) +
                index / 1000;

            if (
                plane.type !== PlaneKind.FLOOR &&
                (plane.leftSideLength < 1 || plane.rightSideLength < 1)
            ) {
                depth = depth + ROOM_DEPTH_OFFSET * 0.5;
            }

            plane.sortDepth = depth;
            plane.sprite.position.set(plane.screenX, plane.screenY);
            // shared depth layer: deeper keys draw first
            plane.sprite.zIndex = -(originKey + depth);
        }

        this._depthDirty = true;

        this.applySpriteStates();
    }

    // visibility + tint pass; cheap enough to run on any state verb
    private applySpriteStates(): void {
        const red = this._bgColor & 0xff;
        const green = (this._bgColor >> 8) & 0xff;
        const blue = (this._bgColor >> 16) & 0xff;

        for (const plane of this._planes) {
            plane.sprite.visible =
                plane.projectionVisible &&
                plane.canBeVisible &&
                this._typeVisibility[plane.type];

            if (plane.type !== PlaneKind.LANDSCAPE && this._bgColorOnly) {
                const r = ((plane.shadeColor & 0xff) * red) / 0xff;
                const g = (((plane.shadeColor >> 8) & 0xff) * green) / 0xff;
                const b = (((plane.shadeColor >> 16) & 0xff) * blue) / 0xff;
                const a = plane.shadeColor >> 24;

                plane.sprite.tint = (a << 24) + (b << 16) + (g << 8) + r;
            } else {
                plane.sprite.tint = plane.shadeColor;
            }
        }
    }

    private getLandscapeWidth(): number {
        let length = 0;

        for (let index = 0; index < this._planeParser.planeCount; index++) {
            if (this._planeParser.getPlaneType(index) !== PlaneKind.LANDSCAPE) continue;

            const vector = this._planeParser.getPlaneLeftSide(index);

            if (vector) length += vector.length;
        }

        return length;
    }

    private getLandscapeHeight(): number {
        let length = 0;

        for (let index = 0; index < this._planeParser.planeCount; index++) {
            if (this._planeParser.getPlaneType(index) !== PlaneKind.LANDSCAPE) continue;

            const vector = this._planeParser.getPlaneRightSide(index);

            if (vector && vector.length > length) length = vector.length;
        }

        return Math.min(length, 5);
    }
}
