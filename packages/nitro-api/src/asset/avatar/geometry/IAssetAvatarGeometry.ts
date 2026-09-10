import { AvatarGeometryType } from '../../../avatar/enum/AvatarGeometryType';

export interface IAssetAvatarGeometry {
    id: AvatarGeometryType;
    width: number;
    height: number;
    dx: number;
    dy: number;
}
