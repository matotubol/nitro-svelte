import { AvatarActionStateType } from '../../avatar/enum/AvatarActionStateType';
import type { IAssetAnimationFrame } from './IAssetAnimationFrame';

export interface IAssetAnimationOverride {
    name: string;
    override?: AvatarActionStateType;
    frames?: IAssetAnimationFrame[];
}
