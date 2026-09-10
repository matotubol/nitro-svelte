import { AvatarBodyPartType } from '../../../avatar/enum/AvatarBodyPartType';
import { IAssetAvatarBodyPartItem } from './IAssetAvatarBodyPartItem';

export interface IAssetAvatarBodyPart {
    id: AvatarBodyPartType;
    x?: number;
    y?: number;
    z?: number;
    radius?: number;
    orderBefore?: AvatarBodyPartType;
    orderAfter?: AvatarBodyPartType;
    items?: IAssetAvatarBodyPartItem[];
}
