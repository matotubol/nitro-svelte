import {
    EventDispatcher,
    type ExtractedImage,
    type IEventDispatcher,
    type IGraphicAssetCollection,
    type IObjectData,
    type IRoomEventHandler,
    type IRoomObject,
    type IRoomObjectEvent,
    type IRoomObjectSprite,
    type IRoomObjectSpriteVisualization,
    type IRoomSpriteMouseEvent,
    RoomObjectCategoryEnum,
    RoomObjectUserTypeName,
    RoomObjectVariableEnum,
    Vector3d,
} from '@nitrodevco/nitro-api';
import { Container, Matrix, Sprite } from 'pixi.js';

import { GetRoomContentLoader } from '../../room/GetRoomContentLoader';
import { ObjectDataUpdateMessage } from '../../room/messages';
import { RoomObject } from '../../room/object';
import { PetFigureData } from '../../session';
import { SubmitTally } from '../../utils/SubmitTally';
import { TextureReadback } from '../../utils/TextureReadback';
import { IsoProjection } from '../coords/IsoProjection';
import type { RasterQueue } from '../frame/RasterQueue';
import type { GpuService } from '../gpu/GpuService';
import type { TextureLease } from '../gpu/TextureLease';
import { resolveLogic, resolveVisualization } from '../room/RoomFactoryRegistry';
import { StageGeometry } from '../room/StageGeometry';
import { VisualDataCache } from '../room/VisualDataCache';

// legacy getGenericRoomObjectImage request; `value` is the color index (furni) or figure (unit)
export type SnapshotRequest = {
    type: string;
    category?: RoomObjectCategoryEnum;
    value?: string;
    // degrees; legacy passed a Vector3d direction
    direction?: number;
    scale?: number;
    extras?: number;
    objectData?: IObjectData;
    state?: number;
    frameCount?: number;
    posture?: string;
};

export type SnapshotImage = ExtractedImage;

// the loader surface snapshots touch; injectable so tests run without downloads
export type SnapshotLoader = {
    isLoaderType(type: string): boolean;
    getCollection(type: string): IGraphicAssetCollection | undefined;
    downloadAssetAsync(type: string): Promise<boolean>;
    getCategoryForType(type: string): RoomObjectCategoryEnum;
    getAssetIconUrl(type: string, colorIndex: string): string | undefined;
    getFurnitureFloorNameForTypeId(typeId: number): string;
    getFurnitureFloorColorIndex(typeId: number): number;
    getFurnitureWallNameForTypeId(typeId: number, extra?: string): string;
    getFurnitureWallColorIndex(typeId: number): number;
};

export type SnapshotDeps = {
    gpu: GpuService;
    // the shared frame raster queue: snapshot renders land in the raster phase
    raster: RasterQueue;
    loader?: () => SnapshotLoader;
};

// logic classes require an event handler; snapshot objects are throwaway, events go nowhere
class NullRoomEventHandler implements IRoomEventHandler {
    private _dispatcher: IEventDispatcher = new EventDispatcher();

    public handleRoomObjectEvent(_event: IRoomObjectEvent): void {}

    public handleRoomCanvasMouseEvent(
        _event: IRoomSpriteMouseEvent,
        _object: IRoomObject,
    ): void {}

    public setRoomObjectEventHandler(
        _handler: ((event: IRoomObjectEvent) => void) | undefined,
    ): void {}

    public setRoomCanvasMouseHandler(
        _handler:
            ((event: IRoomSpriteMouseEvent, object: IRoomObject) => void) | undefined,
    ): void {}

    public get eventDispatcher(): IEventDispatcher {
        return this._dispatcher;
    }
}

const DEFAULT_SCALE = 64;
const SNAPSHOT_OBJECT_ID = 1;

// Port of RoomEngine.getGenericRoomObjectImage on the stage core: builds a throwaway
// object + visualization (no room, no registry), renders its sprite records into an
// arena lease inside the frame's raster phase, reclaims the scratch container.
export class SnapshotService {
    private _deps: SnapshotDeps;
    private _eventHandler = new NullRoomEventHandler();
    // service-lifetime cache, same lifetime the legacy factory cache had
    private _visualCache = new VisualDataCache();
    private _geometries = new Map<number, StageGeometry>();

    constructor(deps: SnapshotDeps) {
        this._deps = deps;
    }

    private get loader(): SnapshotLoader {
        return this._deps.loader ? this._deps.loader() : GetRoomContentLoader();
    }

    // ------------------------------------------------------------------
    // icon urls (pure RoomContentLoader delegation; replaces the RoomEngine pair)
    // ------------------------------------------------------------------

    public getFurnitureFloorIconUrl(typeId: number): string | undefined {
        const loader = this.loader;
        const type = loader.getFurnitureFloorNameForTypeId(typeId);
        const color = loader.getFurnitureFloorColorIndex(typeId).toString();

        return loader.getAssetIconUrl(type, color);
    }

    public getFurnitureWallIconUrl(
        typeId: number,
        extra: string | undefined,
    ): string | undefined {
        const loader = this.loader;
        const type = loader.getFurnitureWallNameForTypeId(typeId, extra);
        const color = loader.getFurnitureWallColorIndex(typeId).toString();

        return loader.getAssetIconUrl(type, color);
    }

    // ------------------------------------------------------------------
    // object snapshots
    // ------------------------------------------------------------------

    // resolves after asset download + the raster-phase render; caller releases the lease
    public async renderObjectImage(
        request: SnapshotRequest,
    ): Promise<TextureLease | undefined> {
        const { type } = request;

        if (!type) return undefined;

        const loader = this.loader;

        if (loader.isLoaderType(type) && !loader.getCollection(type)) {
            if (!(await loader.downloadAssetAsync(type))) return undefined;
        }

        const built = this.buildObject(request);

        if (!built) return undefined;

        const { object, visualization } = built;
        const geometry = this.geometryForScale(request.scale ?? DEFAULT_SCALE);
        const frameCount = request.frameCount ?? -1;

        // the render must land in the raster phase — never mid-frame between phases
        return new Promise<TextureLease | undefined>(resolve => {
            this._deps.raster.enqueue(() => {
                // a throwing job (caught by RasterQueue) must still settle the promise
                let lease: TextureLease | undefined = undefined;

                try {
                    visualization.update(geometry, 0, true, false);

                    for (let i = 0; i < frameCount; i++)
                        visualization.update(geometry, 0, true, false);

                    lease = this.composeAndLease(visualization);
                } finally {
                    resolve(lease);

                    // releases the collection reference the legacy dispose path leaked
                    visualization.asset = undefined;

                    object.tearDown();
                    object.dispose();
                }
            });
        });
    }

    // convenience for the UI: data-url image, lease lifecycle stays inside the stage
    public async renderObjectImageUrl(
        request: SnapshotRequest,
    ): Promise<SnapshotImage | undefined> {
        const lease = await this.renderObjectImage(request);

        if (!lease) return undefined;

        try {
            const renderer = this._deps.gpu.renderer;

            if (!renderer) return undefined;

            return await TextureReadback.readTextureImage(renderer, lease.texture);
        } finally {
            lease.release();
        }
    }

    // port of RoomObjectSpriteVisualization.getImage, minus the container leak
    public composeAndLease(
        visualization: IRoomObjectSpriteVisualization,
    ): TextureLease | undefined {
        const records: IRoomObjectSprite[] = [];

        for (const record of visualization.sprites) {
            if (record && record.visible && record.texture) records.push(record);
        }

        if (!records.length) return undefined;

        records.sort((a, b) => b.relativeDepth - a.relativeDepth);

        const container = new Container();

        for (const record of records) {
            const sprite = new Sprite(record.texture ?? undefined);

            sprite.alpha = record.alpha / 255;
            sprite.tint = record.color;
            sprite.x = record.offsetX;
            sprite.y = record.offsetY;
            sprite.blendMode = record.blendMode;
            sprite.filters = record.filters;

            if (record.flipH) sprite.scale.x = -1;
            if (record.flipV) sprite.scale.y = -1;

            container.addChild(sprite);
        }

        const bounds = container.getLocalBounds();
        const width = Math.max(1, Math.ceil(bounds.width));
        const height = Math.max(1, Math.ceil(bounds.height));

        if (bounds.width <= 0 || bounds.height <= 0) {
            this._deps.gpu.reclaimTree(container);

            return undefined;
        }

        const lease = this._deps.gpu.lease(width, height);
        const renderer = this._deps.gpu.renderer;

        if (renderer) {
            SubmitTally.note();
            renderer.render({
                container,
                target: lease.texture,
                clear: true,
                transform: new Matrix(1, 0, 0, 1, -bounds.x, -bounds.y),
            });
        }

        // scratch sprites die next reclaim; their textures are shared assets, untouched
        this._deps.gpu.reclaimTree(container);

        return lease;
    }

    // port of Room.createRoomObjectAndInitalize + the RoomEngine model-value setup;
    // download already awaited, so the placeholder flow never applies here
    private buildObject(
        request: SnapshotRequest,
    ):
        | { object: RoomObject; visualization: IRoomObjectSpriteVisualization }
        | undefined {
        const loader = this.loader;
        const { type } = request;
        const category = request.category ?? loader.getCategoryForType(type);

        let collection: IGraphicAssetCollection | undefined = undefined;
        let visualizationType = type;
        let logicType = type;

        if (loader.isLoaderType(type)) {
            collection = loader.getCollection(type);

            if (!collection) return undefined;

            if (collection.data.visualizationType)
                visualizationType = collection.data.visualizationType;
            if (collection.data.logicType) logicType = collection.data.logicType;
        }

        const object = new RoomObject(SNAPSHOT_OBJECT_ID, 1, type);
        const visualization = new (resolveVisualization(
            visualizationType,
        ).visualization)();

        visualization.asset = collection;

        const visualizationData = this._visualCache.get(
            type,
            visualizationType,
            collection?.data ?? undefined,
        );

        if (!visualizationData || !visualization.initialize(visualizationData)) {
            visualization.asset = undefined;
            visualization.dispose();
            object.dispose();

            return undefined;
        }

        object.setVisualization(visualization);

        const logic = new (resolveLogic(logicType))();

        logic.eventHandler = this._eventHandler;

        object.setLogic(logic);
        logic.initialize(collection?.data ?? undefined);

        const model = object.model;
        const value = request.value ?? '';

        switch (category) {
            case RoomObjectCategoryEnum.Floor:
            case RoomObjectCategoryEnum.Wall:
                model.setValue(RoomObjectVariableEnum.FurnitureColor, parseInt(value));
                model.setValue(
                    RoomObjectVariableEnum.FurnitureExtras,
                    request.extras ?? NaN,
                );
                break;
            case RoomObjectCategoryEnum.Unit:
                if (
                    type === RoomObjectUserTypeName.User ||
                    type === RoomObjectUserTypeName.Bot ||
                    type === RoomObjectUserTypeName.RentableBot ||
                    type === RoomObjectUserTypeName.Pet
                ) {
                    model.setValue(RoomObjectVariableEnum.Figure, value);
                } else {
                    // pet figure string: "typeId paletteId color [head] [customParts...]"
                    const figureData = new PetFigureData(value);

                    model.setValue(
                        RoomObjectVariableEnum.PetPaletteIndex,
                        figureData.paletteId,
                    );
                    model.setValue(RoomObjectVariableEnum.PetColor, figureData.color);

                    if (figureData.headOnly)
                        model.setValue(RoomObjectVariableEnum.PetHeadOnly, 1);

                    if (figureData.hasCustomParts) {
                        model.setValue(
                            RoomObjectVariableEnum.PetCustomLayerIds,
                            figureData.customLayerIds,
                        );
                        model.setValue(
                            RoomObjectVariableEnum.PetCustomPartsIds,
                            figureData.customPartIds,
                        );
                        model.setValue(
                            RoomObjectVariableEnum.PetCustomPaletteIds,
                            figureData.customPaletteIds,
                        );
                    }

                    if (request.posture)
                        model.setValue(
                            RoomObjectVariableEnum.FigurePosture,
                            request.posture,
                        );
                }
                break;
        }

        const state = request.state ?? -1;

        object.setDirection(new Vector3d(request.direction ?? 0));
        object.setState(state, 0);

        if (state > -1 || request.objectData) {
            const legacyState = request.objectData?.getLegacyString();
            const updateState =
                state > -1
                    ? state
                    : legacyState?.length
                      ? parseInt(legacyState)
                      : state;

            object.processUpdateMessage(
                new ObjectDataUpdateMessage(
                    updateState,
                    request.objectData,
                    request.extras,
                ),
            );
        }

        return { object, visualization: visualization };
    }

    // legacy RoomGeometry(scale, (-135,30,0), (11,11,5)) equivalent, cached per scale
    private geometryForScale(scale: number): StageGeometry {
        let geometry = this._geometries.get(scale);

        if (!geometry) {
            const projection = IsoProjection.createSceneProjection(scale);

            geometry = new StageGeometry(
                () => projection,
                () => scale,
            );

            this._geometries.set(scale, geometry);
        }

        return geometry;
    }
}
