import { AvatarBodyPartType } from '../../avatar/enum/AvatarBodyPartType';
import { AvatarFigurePartType } from '../../avatar/enum/AvatarFigurePartType';

export interface IAssetAnimationAdd {
    id: AvatarFigurePartType | string;
    align?: AvatarBodyPartType;
    blend?: string;
    ink?: number;
    base?: string;
}
