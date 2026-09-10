import { AvatarSetType } from '../../../avatar/enum/AvatarSetType';
import { IAssetAvatarSet } from './IAssetAvatarSet';

export interface IAssetAvatarSetGroup {
    id: AvatarSetType;
    avatarSets: IAssetAvatarSet[];
}
