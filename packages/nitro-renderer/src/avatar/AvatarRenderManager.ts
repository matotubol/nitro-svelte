import type {
    AvatarFigurePartType,
    AvatarScaleType,
    IAvatarEffectListener,
    IAvatarFigureContainer,
    IAvatarImage,
    IAvatarImageListener,
    IAvatarRenderManager,
    IAvatarStructure,
    IEffectMapLibrary,
    IFigureMapLibrary,
    IFigurePartSet,
    IGraphicAsset,
    IStructureData,
} from '@nitrodevco/nitro-api';
import { AvatarGenderType, AvatarSetType } from '@nitrodevco/nitro-api';

import { avatarCollectionKey } from '../assets/AvatarCollectionKey';
import { AssetAliasCollection } from './alias';
import { AvatarAssetDownloadManager } from './AvatarAssetDownloadManager';
import { AvatarFigureContainer } from './AvatarFigureContainer';
import { AvatarImage } from './AvatarImage';
import { AvatarStructure } from './AvatarStructure';
import { SharedFullImageCache } from './cache/SharedFullImageCache';
import {
    HabboAvatarActions,
    HabboAvatarActionsDefault,
    HabboAvatarAnimations,
    HabboAvatarFigureDataDefault,
    HabboAvatarGeometry,
    HabboAvatarPartSets,
} from './data';
import { avatarSixSevenAnimation } from './data/avatarSixSevenAnimation';
import { EffectAssetDownloadManager } from './EffectAssetDownloadManager';
import { FigureDataContainer } from './FigureDataContainer';
import { PlaceHolderAvatarImage } from './PlaceHolderAvatarImage';

export class AvatarRenderManager implements IAvatarRenderManager {
    private static DEFAULT_FIGURE: string = 'hd-99999-99999';

    private _structure: AvatarStructure;
    private _aliasCollection: AssetAliasCollection;
    // manager-lifetime L2: avatars with identical figures share composed frames
    private _sharedFullImages: SharedFullImageCache = new SharedFullImageCache();
    private _avatarAssetDownloadManager: AvatarAssetDownloadManager;
    private _effectAssetDownloadManager: EffectAssetDownloadManager;
    private _placeHolderFigure: AvatarFigureContainer | undefined;
    private _initialized: boolean;
    private _figureMapReady: boolean;
    private _effectMapReady: boolean;
    private _isReady: boolean;

    // presence-derived at call time: AvatarImage consults this before publishing a
    // composed frame to the caches, so a missing library can never poison a key
    private _figureReadyProbe = (container: IAvatarFigureContainer): boolean =>
        this._avatarAssetDownloadManager.isAvatarFigureContainerReady(container);

    constructor() {
        this._structure = new AvatarStructure();
        this._aliasCollection = new AssetAliasCollection();
        this._avatarAssetDownloadManager = new AvatarAssetDownloadManager(
            this._structure,
            libraryName =>
                this._aliasCollection.addCollection(
                    avatarCollectionKey('figures', libraryName),
                ),
        );
        this._effectAssetDownloadManager = new EffectAssetDownloadManager(
            this._structure,
            libraryName =>
                this._aliasCollection.addCollection(
                    avatarCollectionKey('effects', libraryName),
                ),
        );
        this._placeHolderFigure = undefined;
        this._initialized = false;
        this._figureMapReady = false;
        this._effectMapReady = false;
        this._isReady = false;
    }

    public init(): void {
        if (this._initialized) return;

        this._structure.initGeometry(HabboAvatarGeometry);
        this._structure.initPartSets(HabboAvatarPartSets);
        this._structure.actionManager.updateActions(HabboAvatarActionsDefault);
        this._structure.actionManager.updateActions(HabboAvatarActions);
        this._structure.initAnimation(HabboAvatarAnimations);
        this._structure.registerAnimations([avatarSixSevenAnimation]);
        this._structure.initFigureData(HabboAvatarFigureDataDefault);
        this._aliasCollection.init();
        this._initialized = true;

        this.updateReadyState();
    }

    public processFigureMap(data: IFigureMapLibrary[], assetUrl: string) {
        this._avatarAssetDownloadManager.processFigureMap(data, assetUrl);
        this._avatarAssetDownloadManager.processMissingLibraries();
        this._avatarAssetDownloadManager.setReady();
        this._avatarAssetDownloadManager.processPendingContainers();
        this._figureMapReady = true;
        this.updateReadyState();
    }

    public processEffectMap(data: IEffectMapLibrary[], assetUrl: string) {
        this._effectAssetDownloadManager.processEffectMap(data, assetUrl);
        this._effectAssetDownloadManager.processMissingLibraries();
        this._effectAssetDownloadManager.setReady();
        this._effectAssetDownloadManager.processPendingDownloads();
        this._effectMapReady = true;
        this.updateReadyState();
    }

    // Device loss drops the cross-avatar L2 wholesale: every cached handle wraps a
    // texture of the dead device. The clear is release-only — in-use frames survive
    // via their users' refs and die deferred, exactly like an ordinary eviction.
    public clearSharedComposedFrames(): void {
        this._sharedFullImages.clear();
    }

    public createFigureContainer(figure: string): IAvatarFigureContainer {
        return new AvatarFigureContainer(figure);
    }

    public isFigureContainerReady(container: IAvatarFigureContainer): boolean {
        return this._avatarAssetDownloadManager.isAvatarFigureContainerReady(container);
    }

    public createAvatarImage(
        figure: string,
        size: AvatarScaleType,
        gender: AvatarGenderType,
        listener: IAvatarImageListener,
        effectListener: IAvatarEffectListener | undefined = undefined,
    ): IAvatarImage | undefined {
        const container = new AvatarFigureContainer(figure);

        if (gender) this.validateAvatarFigure(container, gender);

        if (this._avatarAssetDownloadManager.isAvatarFigureContainerReady(container))
            return new AvatarImage(
                this._structure,
                this._aliasCollection,
                container,
                size,
                this._effectAssetDownloadManager,
                effectListener,
                undefined,
                this._sharedFullImages,
                this._figureReadyProbe,
            );

        // Pass the caller's figure string through: validateAvatarFigure may have
        // injected mandatory parts above, and the listener compares what it gets
        // back against the figure it already holds.
        this._avatarAssetDownloadManager.downloadAvatarFigure(
            container,
            listener,
            figure,
        );

        return this.createPlaceholderImage(size);
    }

    public createPlaceholderImage(size: AvatarScaleType): IAvatarImage {
        this._placeHolderFigure ??= new AvatarFigureContainer(
            AvatarRenderManager.DEFAULT_FIGURE,
        );
        return new PlaceHolderAvatarImage(
            this._structure,
            this._aliasCollection,
            this._placeHolderFigure,
            size,
            this._effectAssetDownloadManager,
            undefined,
            undefined,
            this._sharedFullImages,
            this._figureReadyProbe,
        );
    }

    public async createAvatarImageAsync(
        figure: string,
        size: AvatarScaleType,
        gender: AvatarGenderType,
    ): Promise<IAvatarImage | undefined> {
        const container = new AvatarFigureContainer(figure);

        if (gender) this.validateAvatarFigure(container, gender);

        if (!this._avatarAssetDownloadManager.isAvatarFigureContainerReady(container))
            await this._avatarAssetDownloadManager.downloadAvatarFigureAsync(container);

        return new AvatarImage(
            this._structure,
            this._aliasCollection,
            container,
            size,
            this._effectAssetDownloadManager,
            undefined,
            undefined,
            this._sharedFullImages,
            this._figureReadyProbe,
        );
    }

    public downloadAvatarFigure(
        container: IAvatarFigureContainer,
        listener: IAvatarImageListener,
        figure?: string,
    ): void {
        this._avatarAssetDownloadManager.downloadAvatarFigure(
            container,
            listener,
            figure ?? container.getFigureString(),
        );
    }

    public async downloadAvatarFigureAsync(
        container: IAvatarFigureContainer,
    ): Promise<void> {
        await this._avatarAssetDownloadManager.downloadAvatarFigureAsync(container);
    }

    public async downloadAvatarEffectAsync(effectId: number): Promise<void> {
        await this._effectAssetDownloadManager.downloadAvatarEffectAsync(effectId);
    }

    public getFigureClubLevel(
        container: IAvatarFigureContainer,
        gender: AvatarGenderType,
        searchParts: string[] = [],
    ): number {
        const figureData = this._structure.figureData;
        const parts = container.getPartTypeIds();

        let clubLevel = 0;

        for (const part of parts) {
            const set = figureData.getSetType(part);

            if (!set) continue;

            const setId = container.getPartSetId(part);
            const partSet = set.getPartSet(setId);
            const palette = figureData.getPalette(set.paletteId);
            const colors = container.getPartColorIds(part);

            if (!partSet) continue;

            clubLevel = Math.max(partSet.clubLevel, clubLevel);

            if (palette && colors)
                for (const colorId of colors) {
                    const color = palette.getColor(colorId);

                    if (!color) continue;

                    clubLevel = Math.max(color.clubLevel, clubLevel);
                }
        }

        if (!searchParts)
            searchParts = this._structure.getBodyPartsUnordered(AvatarSetType.Full);

        for (const part of searchParts) {
            const set = figureData.getSetType(part);

            if (!set) continue;

            if (parts.indexOf(part as AvatarFigurePartType) === -1)
                clubLevel = Math.max(set.optionalFromClubLevel(gender), clubLevel);
        }

        return clubLevel;
    }

    public isValidFigureSetForGender(setId: number, gender: AvatarGenderType): boolean {
        const structure = this.structureData;
        const partSet = structure.getFigurePartSet(setId);

        return !!(
            partSet &&
            (partSet.gender === gender || partSet.gender === AvatarGenderType.Unisex)
        );
    }

    public getFigureStringWithFigureIds(
        figure: string,
        gender: AvatarGenderType,
        setIds: number[],
    ): string {
        const container = new FigureDataContainer();

        container.loadAvatarData(figure, gender);

        for (const partSet of this.resolveFigureSets(setIds))
            container.savePartData(
                partSet.type,
                partSet.id,
                container.getColorIds(partSet.type),
            );

        return container.getFigureString();
    }

    public getMandatoryAvatarPartSetIds(
        gender: AvatarGenderType,
        _arg_2: number,
    ): string[] {
        return this._structure.getMandatorySetTypeIds(gender, _arg_2);
    }

    public getAssetByName(name: string): IGraphicAsset | undefined {
        return this._aliasCollection.getAsset(name);
    }

    public refreshAliases(): void {
        this._aliasCollection.init();
    }

    public get isReady(): boolean {
        return this._isReady;
    }

    public get structure(): IAvatarStructure {
        return this._structure;
    }

    public get structureData(): IStructureData {
        return this._structure.figureData;
    }

    private validateAvatarFigure(
        container: IAvatarFigureContainer,
        gender: AvatarGenderType,
    ): boolean {
        let isValid = false;

        const typeIds = this._structure.getMandatorySetTypeIds(gender, 2);

        if (typeIds) {
            const figureData = this._structure.figureData;

            for (const id of typeIds) {
                if (!container.hasPartType(id)) {
                    const figurePartSet = this._structure.getDefaultPartSet(id, gender);

                    if (!figurePartSet) continue;

                    container.updatePart(id, figurePartSet.id, [0]);

                    isValid = true;
                } else {
                    const setType = figureData.getSetType(id);

                    if (!setType) continue;

                    const figurePartSet = setType.getPartSet(
                        container.getPartSetId(id),
                    );

                    if (figurePartSet) continue;

                    const partSet = this._structure.getDefaultPartSet(id, gender);

                    if (!partSet) continue;

                    container.updatePart(id, partSet.id, [0]);

                    isValid = true;
                }
            }
        }

        return !isValid;
    }

    private resolveFigureSets(setIds: number[]): IFigurePartSet[] {
        const structure = this.structureData;
        const partSets: IFigurePartSet[] = [];

        for (const setId of setIds) {
            const partSet = structure.getFigurePartSet(setId);

            if (partSet) partSets.push(partSet);
        }

        return partSets;
    }

    private updateReadyState(): void {
        this._isReady =
            this._initialized && this._figureMapReady && this._effectMapReady;
    }
}
