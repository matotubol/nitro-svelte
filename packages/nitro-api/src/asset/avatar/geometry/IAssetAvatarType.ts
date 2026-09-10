import { AvatarGeometryType } from '../../../avatar/enum/AvatarGeometryType';
import { IAssetAvatarBodyPart } from './IAssetAvatarBodyPart';

export interface IAssetAvatarType {
    id: AvatarGeometryType;
    bodyParts: IAssetAvatarBodyPart[];
}
