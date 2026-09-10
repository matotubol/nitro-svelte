import { AvatarFigurePartType } from '../../../avatar/enum/AvatarFigurePartType';

export interface IFigureDataPart {
    id: number;
    type: AvatarFigurePartType;
    colorable?: boolean;
    index: number;
    colorindex?: number;
}
