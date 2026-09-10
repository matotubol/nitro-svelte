import { AvatarFigurePartType } from '../../../avatar/enum/AvatarFigurePartType';

export interface IAssetAvatarPartSetItem {
    setType: AvatarFigurePartType;
    flippedSetType?: AvatarFigurePartType;
    removeSetType?: AvatarFigurePartType;
    swim?: string;
}
