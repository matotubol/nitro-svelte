import { AvatarPartSetType } from '../../../avatar/enum/AvatarPartSetType';
import { IAssetAvatarActivePart } from './IAssetAvatarActivePart';

export interface IAssetAvatarActivePartSet {
    id: AvatarPartSetType;
    activeParts: IAssetAvatarActivePart[];
}
