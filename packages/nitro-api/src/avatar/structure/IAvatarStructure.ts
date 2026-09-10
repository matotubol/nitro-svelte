import { IAssetAnimation } from '../../asset/animation/IAssetAnimation';
import { IFigureData } from '../../asset/avatar/figuredata/IFigureData';
import { AvatarGeometryType, AvatarScaleType } from '../enum';
import { IAvatarCanvas } from './IAvatarCanvas';

export interface IAvatarStructure {
    injectFigureData(data: IFigureData): void;
    registerAnimations(data: IAssetAnimation[]): void;
    getCanvas(
        scaleType: AvatarScaleType,
        geometryType: AvatarGeometryType,
    ): IAvatarCanvas | undefined;
}
