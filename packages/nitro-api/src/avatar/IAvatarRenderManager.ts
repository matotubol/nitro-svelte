import type {
    IAssetManager,
    IEffectMapLibrary,
    IFigureMapLibrary,
    IGraphicAsset,
} from '../asset';
import { AvatarGenderType, AvatarScaleType } from './enum';
import type { IAvatarEffectListener } from './IAvatarEffectListener';
import type { IAvatarFigureContainer } from './IAvatarFigureContainer';
import type { IAvatarImage } from './IAvatarImage';
import type { IAvatarImageListener } from './IAvatarImageListener';
import type { IAvatarStructure, IStructureData } from './structure';

export interface IAvatarRenderManager {
    init(): void;
    processFigureMap(data: IFigureMapLibrary[], assetUrl: string): void;
    processEffectMap(data: IEffectMapLibrary[], assetUrl: string): void;
    createFigureContainer(figure: string): IAvatarFigureContainer;
    isFigureContainerReady(container: IAvatarFigureContainer): boolean;
    createPlaceholderImage(size: AvatarScaleType): IAvatarImage;
    createAvatarImage(
        figure: string,
        size: AvatarScaleType,
        gender: AvatarGenderType,
        listener: IAvatarImageListener,
        effectListener?: IAvatarEffectListener | undefined,
    ): IAvatarImage | undefined;
    createAvatarImageAsync(
        figure: string,
        size: AvatarScaleType,
        gender: AvatarGenderType,
    ): Promise<IAvatarImage | undefined>;
    downloadAvatarFigure(
        container: IAvatarFigureContainer,
        listener: IAvatarImageListener,
        figure?: string,
    ): void;
    downloadAvatarFigureAsync(container: IAvatarFigureContainer): Promise<void>;
    downloadAvatarEffectAsync(effectId: number): Promise<void>;
    getFigureClubLevel(
        container: IAvatarFigureContainer,
        gender: AvatarGenderType,
        searchParts?: string[],
    ): number;
    isValidFigureSetForGender(setId: number, gender: AvatarGenderType): boolean;
    getFigureStringWithFigureIds(
        figure: string,
        gender: AvatarGenderType,
        setIds: number[],
    ): string;
    getMandatoryAvatarPartSetIds(gender: AvatarGenderType, _arg_2: number): string[];
    getAssetByName(name: string): IGraphicAsset | undefined;
    refreshAliases(): void;
    clearSharedComposedFrames(): void;
    readonly isReady: boolean;
    readonly structure: IAvatarStructure;
    readonly structureData: IStructureData;
}
