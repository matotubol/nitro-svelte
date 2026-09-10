import { AvatarFigurePartType } from '../../../avatar/enum/AvatarFigurePartType';
import { IAssetAvatarAnimationFrame } from './IAssetAvatarAnimationFrame';

export interface IAssetAvatarAnimationPart {
    setType: AvatarFigurePartType;
    frames: IAssetAvatarAnimationFrame[];
}
