import { AvatarActionStateType } from '../../../avatar/enum/AvatarActionStateType';

export interface IAssetAvatarActionType {
    id: number;
    animated?: boolean;
    preventHeadTurn?: boolean;
    prevents?: (AvatarActionStateType | string)[];
}
