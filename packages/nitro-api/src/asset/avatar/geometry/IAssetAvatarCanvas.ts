import { AvatarScaleType } from '../../../avatar/enum/AvatarScaleType';
import { IAssetAvatarGeometry } from './IAssetAvatarGeometry';

export interface IAssetAvatarCanvas {
    scale: AvatarScaleType;
    geometries: IAssetAvatarGeometry[];
}
