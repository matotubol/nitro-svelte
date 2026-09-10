import type {
    IEventDispatcher,
    IFurnitureData,
    IGraphicAsset,
    IGraphicAssetCollection,
    IPetColorResult,
    IRoomContentListener,
    IRoomContentLoader,
} from '@nitrodevco/nitro-api';
import {
    FurnitureTypeEnum,
    NitroLogger,
    RoomContentLoadedEvent,
    RoomObjectCategoryEnum,
    RoomObjectUserType,
    RoomObjectUserTypeName,
    RoomObjectUserTypeUtils,
} from '@nitrodevco/nitro-api';
import type { Texture } from 'pixi.js';

import { GetAssetManager } from '../assets';
import { getRendererConfig } from '../stage/config/RendererConfig';
import { PetColorResult } from './PetColorResult';

// walkable-surface facts a floor type carries; the stage stamps them onto each
// object's model at creation so surface math never reaches back into the loader
export type FurnitureSurface = {
    readonly canStandOn: boolean;
    readonly canSitOn: boolean;
    readonly canLayOn: boolean;
};

export class RoomContentLoader implements IRoomContentLoader {
    public static ROOM_CONTENT: string = 'room' as const;
    public static TILE_CURSOR: string = 'tile_cursor' as const;
    public static SELECTION_ARROW: string = 'selection_arrow' as const;
    public static PLACE_HOLDER: string = 'place_holder' as const;
    public static PLACE_HOLDER_WALL: string = 'wall_place_holder' as const;
    public static PLACE_HOLDER_PET: string = 'pet_place_holder' as const;
    public static PLACE_HOLDER_DEFAULT: string = RoomContentLoader.PLACE_HOLDER;

    private _iconListener: IRoomContentListener;
    // reference-dropping LRU: icons re-download on a later request, so eviction only
    // costs a fetch through the browser HTTP cache
    private static MAX_CACHED_IMAGES: number = 128;

    private _images: Map<string, HTMLImageElement> = new Map();
    private _assetDownloadPromises: Map<string, Promise<boolean>> = new Map();

    private _activeObjects: { [index: string]: number } = {};
    private _activeObjectTypes: Map<number, string> = new Map();
    private _activeObjectTypeIds: Map<string, number> = new Map();
    // only floor types that carry at least one flag get a row; the record is shared
    // by every object of that type, so stamping it costs no allocation
    private _floorSurfaces: Map<number, FurnitureSurface> = new Map();
    private _objectTypeAdUrls: Map<string, string> = new Map();
    private _wallItems: { [index: string]: number } = {};
    private _wallItemTypes: Map<number, string> = new Map();
    private _wallItemTypeIds: Map<string, number> = new Map();
    private _furniRevisions: Map<string, number> = new Map();
    private _pets: { [index: string]: number } = {};
    private _petColors: Map<number, Map<number, IPetColorResult>> = new Map();
    private _objectAliases: Map<string, string> = new Map();
    private _objectOriginalNames: Map<string, string> = new Map();

    public async init(): Promise<void> {
        const petTypes = getRendererConfig<string[]>('renderer.petTypes') ?? [];

        if (petTypes)
            for (const [index, name] of petTypes.entries()) this._pets[name] = index;

        //await Promise.all(RoomContentLoader.MANDATORY_LIBRARIES.map(value => this.downloadAsset(value)));

        return Promise.resolve();
    }

    public processFurnitureData(furnitureData: IFurnitureData[]): void {
        if (!furnitureData) return;

        for (const furniture of furnitureData) {
            if (!furniture) continue;

            const id = furniture.id;

            let className = furniture.className;

            if (furniture.hasIndexedColor)
                className = className + '*' + furniture.colorIndex;

            const revision = furniture.revision;
            const adUrl = furniture.adUrl;

            if (adUrl && adUrl.length > 0) this._objectTypeAdUrls.set(className, adUrl);

            let name = furniture.className;

            if (furniture.type === FurnitureTypeEnum.Floor) {
                this._activeObjectTypes.set(id, className);
                this._activeObjectTypeIds.set(className, id);

                if (furniture.canStandOn || furniture.canSitOn || furniture.canLayOn) {
                    this._floorSurfaces.set(id, {
                        canStandOn: furniture.canStandOn,
                        canSitOn: furniture.canSitOn,
                        canLayOn: furniture.canLayOn,
                    });
                }

                if (!this._activeObjects[name]) this._activeObjects[name] = 1;
            } else if (furniture.type === FurnitureTypeEnum.Wall) {
                if (name === 'post.it') {
                    className = 'post_it';
                    name = 'post_it';
                }

                if (name === 'post.it.vd') {
                    className = 'post_it_vd';
                    name = 'post_id_vd';
                }

                this._wallItemTypes.set(id, className);
                this._wallItemTypeIds.set(className, id);

                if (!this._wallItems[name]) this._wallItems[name] = 1;
            }

            const existingRevision = this._furniRevisions.get(name);

            if (existingRevision && revision > existingRevision) {
                this._furniRevisions.delete(name);
                this._furniRevisions.set(name, revision);
            }
        }
    }

    public getFurnitureFloorNameForTypeId(typeId: number): string {
        return this.removeColorIndex(this._activeObjectTypes.get(typeId) ?? '');
    }

    public getFurnitureFloorTypeIdForName(name: string): number {
        return this._activeObjectTypeIds.get(name) ?? -1;
    }

    public getFurnitureWallNameForTypeId(typeId: number, extra?: string): string {
        let type = this._wallItemTypes.get(typeId);

        if (type === 'poster' && extra) type = `${type} ${extra}`;

        return this.removeColorIndex(type ?? '');
    }

    public getFurnitureWallTypeIdForName(name: string): number {
        return this._wallItemTypeIds.get(name) ?? -1;
    }

    public getFurnitureFloorColorIndex(typeId: number): number {
        return this.getColorIndexFromName(this._activeObjectTypes.get(typeId) ?? '');
    }

    public getFurnitureWallColorIndex(typeId: number): number {
        return this.getColorIndexFromName(this._wallItemTypes.get(typeId) ?? '');
    }

    // undefined for a type nothing can stand, sit or lay on — most of them
    public getFurnitureFloorSurface(typeId: number): FurnitureSurface | undefined {
        return this._floorSurfaces.get(typeId);
    }

    private getColorIndexFromName(name: string): number {
        const index = name.indexOf('*');

        if (index === -1) return 0;

        return parseInt(name.substr(index + 1));
    }

    private removeColorIndex(name: string): string {
        const index = name.indexOf('*');

        if (index === -1) return name;

        return name.substr(0, index);
    }

    public getRoomObjectAdUrl(type: string): string {
        return this._objectTypeAdUrls.get(type) ?? '';
    }

    public getPetColorResult(
        petIndex: number,
        paletteIndex: number,
    ): IPetColorResult | undefined {
        return this._petColors.get(petIndex)?.get(paletteIndex);
    }

    public getPetColorResultsForTag(
        petIndex: number,
        tagName: string,
    ): IPetColorResult[] {
        const colorResults = this._petColors.get(petIndex);
        const results: IPetColorResult[] = [];

        if (colorResults) {
            for (const result of colorResults.values()) {
                if (result.tag === tagName) results.push(result);
            }
        }

        return results;
    }

    public getCollection(name: string): IGraphicAssetCollection | undefined {
        return GetAssetManager().getCollection(name);
    }

    public getImage(name: string): HTMLImageElement {
        const image = new Image();
        const cached = this._images.get(name);

        if (cached) {
            // LRU touch: re-insertion keeps hot icons out of the eviction window
            this._images.delete(name);
            this._images.set(name, cached);

            image.src = cached.src;
        }

        return image;
    }

    public addAssetToCollection(
        collectionName: string,
        assetName: string,
        texture: Texture,
    ): IGraphicAsset | undefined {
        return GetAssetManager().addAssetToCollection(
            collectionName,
            assetName,
            texture,
        );
    }

    public getPlaceholderName(type: string): string {
        const category = this.getCategoryForType(type);

        switch (category) {
            case RoomObjectCategoryEnum.Floor:
                return RoomContentLoader.PLACE_HOLDER;
            case RoomObjectCategoryEnum.Wall:
                return RoomContentLoader.PLACE_HOLDER_WALL;
            default:
                if (this._pets[type] !== undefined)
                    return RoomContentLoader.PLACE_HOLDER_PET;

                return RoomContentLoader.PLACE_HOLDER_DEFAULT;
        }
    }

    public getCategoryForType(type: string): RoomObjectCategoryEnum {
        if (!type) return RoomObjectCategoryEnum.Minimum;

        if (this._activeObjects[type] !== undefined)
            return RoomObjectCategoryEnum.Floor;

        if (this._wallItems[type] !== undefined) return RoomObjectCategoryEnum.Wall;

        if (this._pets[type] !== undefined) return RoomObjectCategoryEnum.Unit;

        if (type.indexOf('poster') === 0) return RoomObjectCategoryEnum.Wall;

        if (type === 'room') return RoomObjectCategoryEnum.Room;

        if (type === RoomObjectUserTypeName.User) return RoomObjectCategoryEnum.Unit;

        if (type === RoomObjectUserTypeName.Pet) return RoomObjectCategoryEnum.Unit;

        if (type === RoomObjectUserTypeName.Bot) return RoomObjectCategoryEnum.Unit;

        if (type === RoomObjectUserTypeName.RentableBot)
            return RoomObjectCategoryEnum.Unit;

        if (
            type === RoomContentLoader.TILE_CURSOR ||
            type === RoomContentLoader.SELECTION_ARROW
        )
            return RoomObjectCategoryEnum.Cursor;

        return RoomObjectCategoryEnum.Minimum;
    }

    public getPetNameForType(type: number): string | undefined {
        return getRendererConfig<string[]>('renderer.petTypes')?.[type] ?? undefined;
    }

    public isLoaderType(type: string): boolean {
        if (
            RoomObjectUserTypeUtils.getAvatarRealTypeByName(type) ===
            RoomObjectUserType.User
        )
            return false;

        return true;
    }

    public downloadImage(id: number, type: string, param: string): boolean {
        let typeName: string = '';

        let assetUrls: string[] = [];

        if (type && type.indexOf(',') >= 0) {
            typeName = type;
            type = typeName.split(',')[0];
        }

        if (typeName && typeName.length > 0) {
            assetUrls = this.getAssetUrls(typeName, param, true);
        } else {
            assetUrls = this.getAssetUrls(type, param, true);
        }

        if (assetUrls && assetUrls.length) {
            const url = assetUrls[0];

            const image = new Image();

            image.src = url;

            image.onload = () => {
                image.onerror = null;

                const key = [type, param].join('_');

                this._images.delete(key);
                this._images.set(key, image);

                while (this._images.size > RoomContentLoader.MAX_CACHED_IMAGES) {
                    const oldest = this._images.keys().next().value;

                    if (oldest === undefined) break;

                    this._images.delete(oldest);
                }

                this._iconListener.onRoomContentLoaded(id, key, true);
            };

            image.onerror = () => {
                image.onload = null;

                NitroLogger.error('Failed to download asset', url);

                this._iconListener.onRoomContentLoaded(
                    id,
                    [type, param].join('_'),
                    false,
                );
            };

            return true;
        }

        return false;
    }

    public downloadAsset(type: string, events: IEventDispatcher): void {
        void this.getOrCreateAssetDownload(type).then(flag => {
            events.dispatchEvent(
                new RoomContentLoadedEvent(
                    flag
                        ? RoomContentLoadedEvent.RCLE_SUCCESS
                        : RoomContentLoadedEvent.RCLE_FAILURE,
                    type,
                ),
            );
        });
    }

    public async downloadAssetAsync(type: string): Promise<boolean> {
        return this.getOrCreateAssetDownload(type);
    }

    private getOrCreateAssetDownload(type: string): Promise<boolean> {
        if (this.getCollection(type)) return Promise.resolve(true);

        const existing = this._assetDownloadPromises.get(type);

        if (existing) return existing;

        const assetUrl = this.getAssetUrls(type)?.[0];

        if (!assetUrl?.length) {
            NitroLogger.warn(`RoomContentLoader: no asset url resolves for '${type}'`);

            return Promise.resolve(false);
        }

        const promise = GetAssetManager()
            .downloadAsset(assetUrl)
            .then(flag => {
                if (!flag) return false;

                const petIndex = this._pets[type];
                const collection = this.getCollection(type);

                if (petIndex !== undefined && collection?.data.palettes) {
                    const palettes: Map<number, IPetColorResult> = new Map();

                    for (const palette of collection.data.palettes) {
                        const paletteData = collection.palettes.get(palette.id);

                        if (!paletteData) continue;

                        palettes.set(
                            palette.id,
                            new PetColorResult(
                                paletteData.primaryColor,
                                paletteData.secondaryColor,
                                palette.breed ?? 0,
                                palette.colorTag ?? -1,
                                palette.id,
                                palette.master ?? false,
                                palette.tags ?? [],
                            ),
                        );
                    }

                    this._petColors.set(petIndex, palettes);
                }

                return true;
            })
            .catch(() => false)
            .finally(() => this._assetDownloadPromises.delete(type));

        this._assetDownloadPromises.set(type, promise);

        return promise;
    }

    public getAssetAliasName(name: string): string {
        const existing = this._objectAliases.get(name);

        if (!existing) return name;

        return existing;
    }

    public setAssetAliasName(name: string, originalName: string): void {
        this._objectAliases.set(name, originalName);
        this._objectOriginalNames.set(originalName, name);
    }

    public getAssetUrls(
        type: string,
        param: string = '',
        icon: boolean = false,
    ): string[] {
        switch (type) {
            case RoomContentLoader.PLACE_HOLDER:
                return [this.getAssetUrlWithGenericBase('PlaceHolderFurniture')];
            case RoomContentLoader.PLACE_HOLDER_WALL:
                return [this.getAssetUrlWithGenericBase('PlaceHolderWallItem')];
            case RoomContentLoader.PLACE_HOLDER_PET:
                return [this.getAssetUrlWithGenericBase('PlaceHolderPet')];
            case RoomContentLoader.ROOM_CONTENT:
                return [this.getAssetUrlWithGenericBase('HabboRoomContent')];
            case RoomContentLoader.TILE_CURSOR:
                return [this.getAssetUrlWithGenericBase('TileCursor')];
            case RoomContentLoader.SELECTION_ARROW:
                return [this.getAssetUrlWithGenericBase('SelectionArrow')];
            default: {
                const category = this.getCategoryForType(type);

                if (
                    category === RoomObjectCategoryEnum.Floor ||
                    category === RoomObjectCategoryEnum.Wall
                ) {
                    const name = this.getAssetAliasName(type);

                    let assetUrl = icon
                        ? this.getAssetUrlWithFurniIconBase(name)
                        : this.getAssetUrlWithFurniBase(type);

                    if (icon) {
                        const active =
                            param &&
                            param !== '' &&
                            this._activeObjectTypeIds.has(name + '*' + param);

                        assetUrl = assetUrl.replace(
                            /%param%/gi,
                            active ? '_' + param : '',
                        );
                    }

                    return [assetUrl];
                }

                if (category === RoomObjectCategoryEnum.Unit) {
                    return [this.getAssetUrlWithPetBase(type)];
                }
            }
        }

        return [];
    }

    public getAssetIconUrl(type: string, colorIndex: string): string | undefined {
        let assetName: string = '';

        let assetUrls: string[] = [];

        if (type && type.indexOf(',') >= 0) {
            assetName = type;

            type = assetName.split(',')[0];
        }

        if (assetName && assetName.length > 0) {
            assetUrls = this.getAssetUrls(assetName, colorIndex, true);
        } else {
            assetUrls = this.getAssetUrls(type, colorIndex, true);
        }

        if (assetUrls && assetUrls.length) return assetUrls[0];

        return undefined;
    }

    private getAssetUrlWithGenericBase(assetName: string): string {
        return (getRendererConfig<string>('asset.urls.generic') ?? '').replace(
            /%libname%/gi,
            assetName,
        );
    }

    public getAssetUrlWithFurniBase(assetName: string): string {
        return (getRendererConfig<string>('asset.urls.furni') ?? '').replace(
            /%libname%/gi,
            assetName,
        );
    }

    public getAssetUrlWithFurniIconBase(assetName: string): string {
        return (getRendererConfig<string>('asset.urls.icons.furni') ?? '').replace(
            /%libname%/gi,
            assetName,
        );
    }

    public getAssetUrlWithPetBase(assetName: string): string {
        return (getRendererConfig<string>('asset.urls.pet') ?? '').replace(
            /%libname%/gi,
            assetName,
        );
    }

    public setIconListener(listener: IRoomContentListener): void {
        this._iconListener = listener;
    }

    public get pets(): { [index: string]: number } {
        return this._pets;
    }
}
